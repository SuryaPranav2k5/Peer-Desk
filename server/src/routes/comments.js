const express = require('express');
const { z } = require('zod');
const Pod = require('../models/Pod');
const Resource = require('../models/Resource');
const Comment = require('../models/Comment');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');

const router = express.Router({ mergeParams: true });

const createCommentSchema = z.object({
  text: z.string().trim().min(1, 'Comment text is required').max(2000),
});

async function loadResourceAndCheckMember(resourceId, userId) {
  const resource = await Resource.findById(resourceId);
  if (!resource) {
    throw new AppError(404, 'Resource not found');
  }

  const pod = await Pod.findById(resource.podId);
  if (!pod) {
    throw new AppError(404, 'Pod not found');
  }

  const isMember = pod.members.some((m) => String(m) === String(userId));
  if (!isMember) {
    throw new AppError(403, 'You must be a member of this pod');
  }

  return { resource, pod };
}

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    await loadResourceAndCheckMember(req.params.id, req.user._id);

    const comments = await Comment.find({ resourceId: req.params.id })
      .populate('authorId', 'name email')
      .sort({ createdAt: 1 });

    res.json({ comments });
  })
);

router.post(
  '/',
  validate({ body: createCommentSchema }),
  asyncHandler(async (req, res) => {
    await loadResourceAndCheckMember(req.params.id, req.user._id);

    const comment = await Comment.create({
      resourceId: req.params.id,
      authorId: req.user._id,
      text: req.body.text,
    });

    await comment.populate('authorId', 'name email');
    res.status(201).json({ comment });
  })
);

router.delete(
  '/:commentId',
  asyncHandler(async (req, res) => {
    const { pod } = await loadResourceAndCheckMember(req.params.id, req.user._id);

    const comment = await Comment.findOne({
      _id: req.params.commentId,
      resourceId: req.params.id,
    });
    if (!comment) {
      throw new AppError(404, 'Comment not found');
    }

    const isAuthor = String(comment.authorId) === String(req.user._id);
    const isPodCreator = String(pod.createdBy) === String(req.user._id);
    if (!isAuthor && !isPodCreator) {
      throw new AppError(403, 'Only the comment author or pod creator can delete this comment');
    }

    await comment.deleteOne();
    res.json({ message: 'Comment deleted' });
  })
);

module.exports = router;
