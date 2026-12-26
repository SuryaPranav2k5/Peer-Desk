const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const Pod = require('../models/Pod');
const Resource = require('../models/Resource');
const Comment = require('../models/Comment');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');

const router = express.Router();

const createPodSchema = z.object({
  name: z.string().trim().min(2, 'Pod name must be at least 2 characters').max(100),
  description: z.string().trim().max(500).optional().default(''),
  visibility: z.enum(['public', 'private']).optional().default('public'),
});

const updatePodSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(['public', 'private']).optional(),
});

const joinByCodeSchema = z.object({
  inviteCode: z.string().trim().min(1, 'Invite code is required'),
});

function generateInviteCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function serializePodForUser(pod, userId) {
  const obj = pod.toObject();
  const isMember = pod.members.some((m) => String(m._id || m) === String(userId));
  const isCreator = String(pod.createdBy?._id || pod.createdBy) === String(userId);
  if (!isMember) {
    delete obj.inviteCode;
  }
  if (!isCreator) {
    delete obj.pendingMembers;
  }
  return obj;
}

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const scope = req.query.scope === 'all' ? 'all' : 'mine';
    const filter =
      scope === 'all'
        ? { $or: [{ visibility: 'public' }, { visibility: { $exists: false } }, { members: req.user._id }] }
        : { members: req.user._id };

    const pods = await Pod.find(filter)
      .populate('createdBy', 'name email')
      .populate('members', 'name email')
      .populate('pendingMembers', 'name email')
      .sort({ createdAt: -1 });

    res.json({ pods: pods.map((p) => serializePodForUser(p, req.user._id)) });
  })
);

router.post(
  '/',
  validate({ body: createPodSchema }),
  asyncHandler(async (req, res) => {
    const { name, description, visibility } = req.body;
    const pod = await Pod.create({
      name,
      description,
      visibility,
      inviteCode: visibility === 'private' ? generateInviteCode() : null,
      createdBy: req.user._id,
      members: [req.user._id],
    });

    await pod.populate('createdBy', 'name email');
    await pod.populate('members', 'name email');

    res.status(201).json({ pod: serializePodForUser(pod, req.user._id) });
  })
);

router.post(
  '/join-by-code',
  validate({ body: joinByCodeSchema }),
  asyncHandler(async (req, res) => {
    const code = req.body.inviteCode.trim().toUpperCase();
    const existing = await Pod.findOne({ visibility: 'private', inviteCode: code });

    if (!existing) {
      throw new AppError(404, 'No private pod found with that invite code');
    }

    const alreadyMember = existing.members.some((m) => String(m) === String(req.user._id));
    if (alreadyMember) {
      throw new AppError(409, 'You are already a member of this pod');
    }

    const alreadyPending = existing.pendingMembers.some((m) => String(m) === String(req.user._id));
    if (alreadyPending) {
      throw new AppError(409, 'Your join request is already pending owner approval');
    }

    existing.pendingMembers.push(req.user._id);
    await existing.save();

    res.status(202).json({
      status: 'pending',
      message: 'Join request sent. Waiting for pod owner approval.',
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const pod = await Pod.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('members', 'name email')
      .populate('pendingMembers', 'name email');

    if (!pod) {
      throw new AppError(404, 'Pod not found');
    }

    const isMember = pod.members.some((m) => String(m._id || m) === String(req.user._id));
    if (pod.visibility === 'private' && !isMember) {
      throw new AppError(403, 'This pod is private');
    }

    res.json({ pod: serializePodForUser(pod, req.user._id) });
  })
);

router.patch(
  '/:id',
  validate({ body: updatePodSchema }),
  asyncHandler(async (req, res) => {
    const pod = await Pod.findById(req.params.id);
    if (!pod) {
      throw new AppError(404, 'Pod not found');
    }

    if (String(pod.createdBy) !== String(req.user._id)) {
      throw new AppError(403, 'Only the pod creator can update this pod');
    }

    if (req.body.name !== undefined) pod.name = req.body.name;
    if (req.body.description !== undefined) pod.description = req.body.description;
    if (req.body.visibility !== undefined) {
      pod.visibility = req.body.visibility;
      if (pod.visibility === 'private' && !pod.inviteCode) {
        pod.inviteCode = generateInviteCode();
      } else if (pod.visibility === 'public') {
        pod.inviteCode = null;
      }
    }
    await pod.save();

    await pod.populate('createdBy', 'name email');
    await pod.populate('members', 'name email');

    res.json({ pod: serializePodForUser(pod, req.user._id) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const pod = await Pod.findById(req.params.id);
    if (!pod) {
      throw new AppError(404, 'Pod not found');
    }

    if (String(pod.createdBy) !== String(req.user._id)) {
      throw new AppError(403, 'Only the pod creator can delete this pod');
    }

    const resources = await Resource.find({ podId: pod._id }).select('_id');
    const resourceIds = resources.map((r) => r._id);
    if (resourceIds.length > 0) {
      await Comment.deleteMany({ resourceId: { $in: resourceIds } });
    }
    await Resource.deleteMany({ podId: pod._id });
    await pod.deleteOne();

    res.json({ message: 'Pod deleted' });
  })
);

router.post(
  '/:id/join',
  asyncHandler(async (req, res) => {
    const existing = await Pod.findById(req.params.id);
    if (!existing) {
      throw new AppError(404, 'Pod not found');
    }

    const alreadyMember = existing.members.some((m) => String(m) === String(req.user._id));
    if (alreadyMember) {
      throw new AppError(409, 'You are already a member of this pod');
    }

    if (existing.visibility === 'private') {
      const code = String(req.body?.inviteCode || '').trim().toUpperCase();
      if (!code || code !== existing.inviteCode) {
        throw new AppError(403, 'Valid invite code required to join a private pod');
      }

      const alreadyPending = existing.pendingMembers.some(
        (m) => String(m) === String(req.user._id)
      );
      if (alreadyPending) {
        throw new AppError(409, 'Your join request is already pending owner approval');
      }

      existing.pendingMembers.push(req.user._id);
      await existing.save();

      return res.status(202).json({
        status: 'pending',
        message: 'Join request sent. Waiting for pod owner approval.',
      });
    }

    const pod = await Pod.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { members: req.user._id } },
      { new: true }
    )
      .populate('createdBy', 'name email')
      .populate('members', 'name email')
      .populate('pendingMembers', 'name email');

    res.json({ pod: serializePodForUser(pod, req.user._id) });
  })
);

router.post(
  '/:id/requests/:userId/accept',
  asyncHandler(async (req, res) => {
    const pod = await Pod.findById(req.params.id);
    if (!pod) {
      throw new AppError(404, 'Pod not found');
    }

    if (String(pod.createdBy) !== String(req.user._id)) {
      throw new AppError(403, 'Only the pod owner can accept join requests');
    }

    const isPending = pod.pendingMembers.some((m) => String(m) === String(req.params.userId));
    if (!isPending) {
      throw new AppError(404, 'Join request not found');
    }

    const updated = await Pod.findByIdAndUpdate(
      req.params.id,
      {
        $pull: { pendingMembers: req.params.userId },
        $addToSet: { members: req.params.userId },
      },
      { new: true }
    )
      .populate('createdBy', 'name email')
      .populate('members', 'name email')
      .populate('pendingMembers', 'name email');

    res.json({ pod: serializePodForUser(updated, req.user._id) });
  })
);

router.post(
  '/:id/requests/:userId/reject',
  asyncHandler(async (req, res) => {
    const pod = await Pod.findById(req.params.id);
    if (!pod) {
      throw new AppError(404, 'Pod not found');
    }

    if (String(pod.createdBy) !== String(req.user._id)) {
      throw new AppError(403, 'Only the pod owner can reject join requests');
    }

    const isPending = pod.pendingMembers.some((m) => String(m) === String(req.params.userId));
    if (!isPending) {
      throw new AppError(404, 'Join request not found');
    }

    const updated = await Pod.findByIdAndUpdate(
      req.params.id,
      { $pull: { pendingMembers: req.params.userId } },
      { new: true }
    )
      .populate('createdBy', 'name email')
      .populate('members', 'name email')
      .populate('pendingMembers', 'name email');

    res.json({ pod: serializePodForUser(updated, req.user._id) });
  })
);

router.post(
  '/:id/leave',
  asyncHandler(async (req, res) => {
    const pod = await Pod.findById(req.params.id);
    if (!pod) {
      throw new AppError(404, 'Pod not found');
    }

    if (String(pod.createdBy) === String(req.user._id)) {
      throw new AppError(400, 'Pod creator cannot leave; delete the pod instead');
    }

    const isMember = pod.members.some((m) => String(m) === String(req.user._id));
    if (!isMember) {
      throw new AppError(400, 'You are not a member of this pod');
    }

    pod.members = pod.members.filter((m) => String(m) !== String(req.user._id));
    await pod.save();

    res.json({ message: 'Left pod' });
  })
);

router.post(
  '/:id/rotate-invite',
  asyncHandler(async (req, res) => {
    const pod = await Pod.findById(req.params.id);
    if (!pod) {
      throw new AppError(404, 'Pod not found');
    }

    if (String(pod.createdBy) !== String(req.user._id)) {
      throw new AppError(403, 'Only the pod creator can rotate the invite code');
    }

    if (pod.visibility !== 'private') {
      throw new AppError(400, 'Only private pods have an invite code');
    }

    pod.inviteCode = generateInviteCode();
    await pod.save();
    await pod.populate('createdBy', 'name email');
    await pod.populate('members', 'name email');

    res.json({ pod: serializePodForUser(pod, req.user._id) });
  })
);

module.exports = router;
