const express = require('express');
const mongoose = require('mongoose');
const Pod = require('../models/Pod');
const Resource = require('../models/Resource');
const Comment = require('../models/Comment');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');

const router = express.Router();

router.use(requireAuth);

router.get(
  '/pod/:id',
  asyncHandler(async (req, res) => {
    const pod = await Pod.findById(req.params.id);
    if (!pod) {
      throw new AppError(404, 'Pod not found');
    }

    const isMember = pod.members.some((m) => String(m) === String(req.user._id));
    if (!isMember) {
      throw new AppError(403, 'You must be a member of this pod');
    }

    const podObjectId = new mongoose.Types.ObjectId(req.params.id);

    const [resourcesByTag, resourcesByType, resourceDaily, resourceIds] = await Promise.all([
      Resource.aggregate([
        { $match: { podId: podObjectId } },
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 12 },
        { $project: { _id: 0, tag: '$_id', count: 1 } },
      ]),
      Resource.aggregate([
        { $match: { podId: podObjectId } },
        { $group: { _id: '$type', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, type: '$_id', count: 1 } },
      ]),
      Resource.aggregate([
        { $match: { podId: podObjectId } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            resources: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: '$_id', resources: 1 } },
      ]),
      Resource.find({ podId: podObjectId }).distinct('_id'),
    ]);

    const commentDaily =
      resourceIds.length > 0
        ? await Comment.aggregate([
            { $match: { resourceId: { $in: resourceIds } } },
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                comments: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
            { $project: { _id: 0, date: '$_id', comments: 1 } },
          ])
        : [];

    const dailyMap = new Map();
    for (const item of resourceDaily) {
      dailyMap.set(item.date, { date: item.date, resources: item.resources, comments: 0 });
    }
    for (const item of commentDaily) {
      const existing = dailyMap.get(item.date) || { date: item.date, resources: 0, comments: 0 };
      existing.comments = item.comments;
      dailyMap.set(item.date, existing);
    }

    const activityByDay = Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    const totalResources = resourcesByType.reduce((acc, item) => acc + item.count, 0);
    const totalComments = commentDaily.reduce((acc, item) => acc + item.comments, 0);

    res.json({
      summary: {
        totalResources,
        totalComments,
        memberCount: pod.members.length,
        topTag: resourcesByTag[0]?.tag || null,
      },
      resourcesByTag,
      resourcesByType,
      activityByDay,
    });
  })
);

module.exports = router;
