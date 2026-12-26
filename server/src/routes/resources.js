const express = require('express');
const { z } = require('zod');
const Pod = require('../models/Pod');
const Resource = require('../models/Resource');
const Comment = require('../models/Comment');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');

const router = express.Router();

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const createResourceSchema = z
  .object({
    title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
    type: z.enum(['note', 'link', 'file']),
    content: z.string().trim().max(20000).optional().default(''),
    url: z.string().trim().max(2048).optional().default(''),
    tags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
    podId: z.string().min(1, 'podId is required'),
  })
  .refine(
    (data) => {
      if (data.type === 'note') return data.content.length > 0;
      return data.url.length > 0 && isHttpUrl(data.url);
    },
    {
      message: 'Notes require content; links and files require a valid http(s) URL',
    }
  );

const updateResourceSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    type: z.enum(['note', 'link', 'file']).optional(),
    content: z.string().trim().max(20000).optional(),
    url: z.string().trim().max(2048).optional(),
    tags: z.array(z.string().trim().max(40)).max(20).optional(),
  })
  .refine((data) => !data.url || isHttpUrl(data.url), {
    message: 'URL must be a valid http(s) URL',
  });

async function assertPodMember(podId, userId) {
  const pod = await Pod.findById(podId);
  if (!pod) {
    throw new AppError(404, 'Pod not found');
  }
  const isMember = pod.members.some((m) => String(m) === String(userId));
  if (!isMember) {
    throw new AppError(403, 'You must be a member of this pod');
  }
  return pod;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { podId, q, tag } = req.query;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const skip = (page - 1) * limit;
    const filter = {};

    if (podId) {
      await assertPodMember(podId, req.user._id);
      filter.podId = podId;
    } else {
      const myPods = await Pod.find({ members: req.user._id }).select('_id');
      filter.podId = { $in: myPods.map((p) => p._id) };
    }

    if (tag && String(tag).trim()) {
      filter.tags = String(tag).trim().toLowerCase();
    }

    const searchQuery = q ? String(q).trim() : '';
    let resources;

    if (searchQuery) {
      const textFilter = { ...filter, $text: { $search: searchQuery } };
      resources = await Resource.find(textFilter, { score: { $meta: 'textScore' } })
        .populate('uploadedBy', 'name email')
        .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
        .skip(skip)
        .limit(limit);

      // Fallback to safe partial-word regex if stemmed $text returns no hits
      if (resources.length === 0) {
        const rx = new RegExp(escapeRegex(searchQuery), 'i');
        const regexFilter = {
          ...filter,
          $or: [{ title: rx }, { content: rx }, { tags: rx }],
        };
        resources = await Resource.find(regexFilter)
          .populate('uploadedBy', 'name email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit);
      }
    } else {
      resources = await Resource.find(filter)
        .populate('uploadedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);
    }

    res.json({ resources });
  })
);

router.post(
  '/',
  validate({ body: createResourceSchema }),
  asyncHandler(async (req, res) => {
    const { title, type, content, url, tags, podId } = req.body;
    await assertPodMember(podId, req.user._id);

    const resource = await Resource.create({
      title,
      type,
      content,
      url,
      tags,
      podId,
      uploadedBy: req.user._id,
    });

    await resource.populate('uploadedBy', 'name email');
    res.status(201).json({ resource });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const resource = await Resource.findById(req.params.id).populate('uploadedBy', 'name email');
    if (!resource) {
      throw new AppError(404, 'Resource not found');
    }

    const pod = await assertPodMember(resource.podId, req.user._id);
    res.json({ resource, podCreatedBy: pod.createdBy });
  })
);

router.patch(
  '/:id',
  validate({ body: updateResourceSchema }),
  asyncHandler(async (req, res) => {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      throw new AppError(404, 'Resource not found');
    }

    const pod = await assertPodMember(resource.podId, req.user._id);
    const isOwner = String(resource.uploadedBy) === String(req.user._id);
    const isPodCreator = String(pod.createdBy) === String(req.user._id);

    if (!isOwner && !isPodCreator) {
      throw new AppError(403, 'Only the uploader or pod creator can edit this resource');
    }

    const updatable = ['title', 'type', 'content', 'url', 'tags'];
    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        resource[field] = req.body[field];
      }
    }

    await resource.save();
    await resource.populate('uploadedBy', 'name email');
    res.json({ resource });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      throw new AppError(404, 'Resource not found');
    }

    const pod = await assertPodMember(resource.podId, req.user._id);
    const isOwner = String(resource.uploadedBy) === String(req.user._id);
    const isPodCreator = String(pod.createdBy) === String(req.user._id);

    if (!isOwner && !isPodCreator) {
      throw new AppError(403, 'Only the uploader or pod creator can delete this resource');
    }

    await Comment.deleteMany({ resourceId: resource._id });
    await resource.deleteOne();

    res.json({ message: 'Resource deleted' });
  })
);

module.exports = router;
