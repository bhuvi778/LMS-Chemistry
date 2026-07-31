import asyncHandler from 'express-async-handler';
import Course from '../models/Course.js';
import YtPlaylist from '../models/YtPlaylist.js';

const sortLectures = (lectures = []) =>
  [...lectures].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

const serializePlaylist = (playlist) => ({
  ...playlist,
  lectures: sortLectures(playlist.lectures || []),
});

const normalizeText = (value = '') => String(value || '').trim();

export const getMyYtPlaylists = asyncHandler(async (req, res) => {
  const category = normalizeText(req.user?.category);

  const [playlists, coursesWithLectures] = await Promise.all([
    YtPlaylist.find({ isActive: true })
      .sort({ order: 1, createdAt: -1 })
      .lean(),
    Course.find({
      isPublished: true,
      'ytLectures.0': { $exists: true },
    })
      .select('title category categories subCategories ytLectures createdAt')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const globalPlaylists = playlists.map((playlist) => ({
    ...playlist,
    lectures: sortLectures(playlist.lectures || []).filter((lecture) => lecture.isActive !== false),
  }));

  const coursePlaylists = coursesWithLectures.map((course) => ({
    _id: `course-${course._id}`,
    title: course.title,
    category: course.category || course.categories?.[0] || 'Free YT Lectures',
    subcategory: course.subCategories?.[0] || '',
    description: 'Free YouTube lectures from course content.',
    isActive: true,
    order: 999,
    source: 'course',
    courseId: course._id,
    lectures: sortLectures(course.ytLectures || []).filter((lecture) => lecture.isActive !== false),
  }));

  res.json(
    [...globalPlaylists, ...coursePlaylists]
      .filter((playlist) => playlist.lectures.length > 0)
      .sort((a, b) => {
        if (!category) return 0;
        const aMatches = normalizeText(a.category) === category;
        const bMatches = normalizeText(b.category) === category;
        if (aMatches === bMatches) return 0;
        return aMatches ? -1 : 1;
      })
  );
});

export const adminListYtPlaylists = asyncHandler(async (_req, res) => {
  const playlists = await YtPlaylist.find().sort({ category: 1, order: 1, createdAt: -1 }).lean();
  res.json(playlists.map(serializePlaylist));
});

export const adminUpdateYtPlaylist = asyncHandler(async (req, res) => {
  const playlist = await YtPlaylist.findById(req.params.playlistId);
  if (!playlist) {
    res.status(404);
    throw new Error('Playlist not found');
  }

  const title = normalizeText(req.body.title);
  if (!title) {
    res.status(400);
    throw new Error('Playlist name is required');
  }

  const duplicate = await YtPlaylist.findOne({
    _id: { $ne: playlist._id },
    category: playlist.category,
    subcategory: playlist.subcategory,
    title,
  }).select('_id');
  if (duplicate) {
    res.status(409);
    throw new Error('A playlist with this name already exists in this category');
  }

  playlist.title = title;
  await playlist.save();
  res.json(serializePlaylist(playlist.toObject()));
});

export const adminAddYtLectureToPlaylist = asyncHandler(async (req, res) => {
  const {
    playlistId,
    playlistTitle,
    category,
    subcategory = '',
    playlistDescription = '',
    playlistOrder = 0,
    ...lecture
  } = req.body;

  const cleanCategory = normalizeText(category);
  const cleanTitle = normalizeText(playlistTitle);

  if (!cleanCategory) {
    res.status(400);
    throw new Error('Category is required');
  }
  if (!playlistId && !cleanTitle) {
    res.status(400);
    throw new Error('Select a playlist or enter a new playlist name');
  }
  if (!normalizeText(lecture.title)) {
    res.status(400);
    throw new Error('Lecture title is required');
  }
  if (!normalizeText(lecture.youtubeUrl)) {
    res.status(400);
    throw new Error('YouTube link is required');
  }

  let playlist = playlistId ? await YtPlaylist.findById(playlistId) : null;
  if (!playlist) {
    playlist = await YtPlaylist.findOneAndUpdate(
      {
        category: cleanCategory,
        subcategory: normalizeText(subcategory),
        title: cleanTitle,
      },
      {
        $setOnInsert: {
          category: cleanCategory,
          subcategory: normalizeText(subcategory),
          title: cleanTitle,
          description: normalizeText(playlistDescription),
          order: Number(playlistOrder) || 0,
          isActive: true,
        },
      },
      { new: true, upsert: true, runValidators: true }
    );
  }

  playlist.category = cleanCategory;
  playlist.subcategory = normalizeText(subcategory);
  if (cleanTitle) playlist.title = cleanTitle;
  if (playlistDescription !== undefined) playlist.description = normalizeText(playlistDescription);
  playlist.order = Number(playlistOrder ?? playlist.order) || 0;

  const lecturePayload = {
    title: normalizeText(lecture.title),
    youtubeUrl: normalizeText(lecture.youtubeUrl),
    duration: normalizeText(lecture.duration),
    description: normalizeText(lecture.description),
    notesTitle: normalizeText(lecture.notesTitle) || 'Class Notes PDF',
    notesPdfUrl: normalizeText(lecture.notesPdfUrl),
    order: Number(lecture.order) || 0,
    isActive: lecture.isActive !== false,
  };

  playlist.lectures.push(lecturePayload);
  await playlist.save();

  res.status(201).json(serializePlaylist(playlist.toObject()));
});

export const adminUpdateYtLectureInPlaylist = asyncHandler(async (req, res) => {
  const playlist = await YtPlaylist.findById(req.params.playlistId);
  if (!playlist) {
    res.status(404);
    throw new Error('Playlist not found');
  }

  const lecture = playlist.lectures.id(req.params.lectureId);
  if (!lecture) {
    res.status(404);
    throw new Error('Lecture not found');
  }

  if (!normalizeText(req.body.title)) {
    res.status(400);
    throw new Error('Lecture title is required');
  }
  if (!normalizeText(req.body.youtubeUrl)) {
    res.status(400);
    throw new Error('YouTube link is required');
  }

  if (req.body.category !== undefined && normalizeText(req.body.category)) {
    playlist.category = normalizeText(req.body.category);
  }
  if (req.body.subcategory !== undefined) playlist.subcategory = normalizeText(req.body.subcategory);
  if (req.body.playlistTitle !== undefined && normalizeText(req.body.playlistTitle)) {
    playlist.title = normalizeText(req.body.playlistTitle);
  }
  if (req.body.playlistDescription !== undefined) {
    playlist.description = normalizeText(req.body.playlistDescription);
  }
  if (req.body.playlistOrder !== undefined) {
    playlist.order = Number(req.body.playlistOrder) || 0;
  }

  lecture.title = normalizeText(req.body.title);
  lecture.youtubeUrl = normalizeText(req.body.youtubeUrl);
  lecture.duration = normalizeText(req.body.duration);
  lecture.description = normalizeText(req.body.description);
  lecture.notesTitle = normalizeText(req.body.notesTitle) || 'Class Notes PDF';
  lecture.notesPdfUrl = normalizeText(req.body.notesPdfUrl);
  lecture.order = Number(req.body.order) || 0;
  lecture.isActive = req.body.isActive !== false;

  await playlist.save();
  res.json(serializePlaylist(playlist.toObject()));
});

export const adminDeleteYtLectureFromPlaylist = asyncHandler(async (req, res) => {
  const playlist = await YtPlaylist.findById(req.params.playlistId);
  if (!playlist) {
    res.status(404);
    throw new Error('Playlist not found');
  }

  const before = playlist.lectures.length;
  playlist.lectures = playlist.lectures.filter(
    (lecture) => lecture._id.toString() !== req.params.lectureId
  );
  if (playlist.lectures.length === before) {
    res.status(404);
    throw new Error('Lecture not found');
  }

  await playlist.save();
  res.json({ message: 'YT lecture deleted' });
});

export const adminDeleteYtPlaylist = asyncHandler(async (req, res) => {
  const playlist = await YtPlaylist.findByIdAndDelete(req.params.playlistId);
  if (!playlist) {
    res.status(404);
    throw new Error('Playlist not found');
  }
  res.json({ message: 'Playlist deleted' });
});
