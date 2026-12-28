const express = require('express');
const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const tokenVerify = require('../middleware/tokenVerify');

const router = express.Router();

router.patch('/:id', tokenVerify, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Identificador de comentario no válido' });
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      return res.status(404).json({ error: 'Comentario no encontrado' });
    }

    if (comment.user.toString() !== req.user.sub) {
      return res.status(403).json({
        error: 'No tienes permiso para editar este comentario.',
      });
    }

    const body = req.body || {};
    let changed = false;

    if (body.text !== undefined) {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (text.length < 3 || text.length > 1000) {
        return res.status(400).json({
          error: 'El comentario debe tener entre 3 y 1000 caracteres.',
        });
      }
      comment.text = text;
      changed = true;
    }

    if (body.rating !== undefined) {
      if (body.rating === null || body.rating === '') {
        comment.rating = undefined;
      } else if (
        typeof body.rating !== 'number' ||
        !Number.isInteger(body.rating) ||
        body.rating < 1 ||
        body.rating > 5
      ) {
        return res.status(400).json({
          error: 'La valoración debe ser un número entero entre 1 y 5.',
        });
      } else {
        comment.rating = body.rating;
      }
      changed = true;
    }

    if (!changed) {
      return res.status(400).json({
        error: 'Debes enviar text o rating para actualizar el comentario.',
      });
    }

    await comment.save();
    await comment.populate('user', 'username fullname');

    res.json({
      message: 'Comentario actualizado',
      data: comment,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', tokenVerify, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Identificador de comentario no válido' });
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      return res.status(404).json({ error: 'Comentario no encontrado' });
    }

    if (comment.user.toString() !== req.user.sub) {
      return res.status(403).json({
        error: 'No tienes permiso para eliminar este comentario.',
      });
    }

    await comment.deleteOne();

    res.json({
      message: 'Comentario eliminado',
      deletedId: id,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;