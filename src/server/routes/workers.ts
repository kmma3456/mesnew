import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db/prisma'
import { prismaFail } from '../lib/prismaError'
import { parsePositiveIntParam } from '../lib/params'

const createBody = z.object({
  workerCode: z.string().trim().min(1).max(64),
  workerName: z.string().trim().min(1).max(200),
  team: z.string().trim().max(100).optional().nullable(),
  position: z.string().trim().max(100).optional().nullable(),
  skillLevel: z.string().trim().max(50).optional().nullable(),
  phone: z.string().trim().max(50).optional().nullable(),
  hireDate: z.string().trim().optional().nullable(),
  status: z.string().trim().max(20).optional(),
})

const updateBody = createBody.partial()

export const workersRouter = Router()

const workerSelect = {
  id: true,
  workerCode: true,
  workerName: true,
  team: true,
  position: true,
  skillLevel: true,
  phone: true,
  hireDate: true,
  status: true,
  createdAt: true,
} as const

workersRouter.get('/workers', async (_req, res) => {
  try {
    const items = await prisma.worker.findMany({
      take: 2000,
      orderBy: [{ workerCode: 'asc' }, { id: 'asc' }],
      select: workerSelect,
    })
    return res.json({ ok: true, items })
  } catch (e) {
    return prismaFail(res, e)
  }
})

workersRouter.get('/workers/:id', async (req, res) => {
  const id = parsePositiveIntParam(req.params.id)
  if (!id) return res.status(400).json({ ok: false, error: 'INVALID_ID' })
  try {
    const item = await prisma.worker.findUnique({
      where: { id },
      select: workerSelect,
    })
    if (!item) return res.status(404).json({ ok: false, error: 'NOT_FOUND' })
    return res.json({ ok: true, item })
  } catch (e) {
    return prismaFail(res, e)
  }
})

workersRouter.post('/workers', async (req, res) => {
  const parsed = createBody.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ ok: false, error: 'VALIDATION_ERROR', details: parsed.error.flatten() })
  }
  const b = parsed.data
  try {
    const item = await prisma.worker.create({
      data: {
        workerCode: b.workerCode,
        workerName: b.workerName,
        team: b.team ?? undefined,
        position: b.position ?? undefined,
        skillLevel: b.skillLevel ?? undefined,
        phone: b.phone ?? undefined,
        hireDate: b.hireDate == null || b.hireDate.trim() === '' ? undefined : new Date(b.hireDate),
        status: b.status ?? 'ACTIVE',
      },
      select: workerSelect,
    })
    return res.status(201).json({ ok: true, item })
  } catch (e) {
    return prismaFail(res, e)
  }
})

workersRouter.patch('/workers/:id', async (req, res) => {
  const id = parsePositiveIntParam(req.params.id)
  if (!id) return res.status(400).json({ ok: false, error: 'INVALID_ID' })
  const parsed = updateBody.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ ok: false, error: 'VALIDATION_ERROR', details: parsed.error.flatten() })
  }
  const b = parsed.data
  if (Object.keys(b).length === 0) return res.status(400).json({ ok: false, error: 'EMPTY_BODY' })
  try {
    const data = {
      ...(b.workerCode !== undefined ? { workerCode: b.workerCode } : {}),
      ...(b.workerName !== undefined ? { workerName: b.workerName } : {}),
      ...(b.team !== undefined ? { team: b.team } : {}),
      ...(b.position !== undefined ? { position: b.position } : {}),
      ...(b.skillLevel !== undefined ? { skillLevel: b.skillLevel } : {}),
      ...(b.phone !== undefined ? { phone: b.phone } : {}),
      ...(b.hireDate !== undefined
        ? { hireDate: b.hireDate == null || b.hireDate.trim() === '' ? null : new Date(b.hireDate) }
        : {}),
      ...(b.status !== undefined ? { status: b.status } : {}),
    }
    const item = await prisma.worker.update({
      where: { id },
      data,
      select: workerSelect,
    })
    return res.json({ ok: true, item })
  } catch (e) {
    return prismaFail(res, e)
  }
})

workersRouter.delete('/workers/:id', async (req, res) => {
  const id = parsePositiveIntParam(req.params.id)
  if (!id) return res.status(400).json({ ok: false, error: 'INVALID_ID' })
  try {
    await prisma.worker.delete({ where: { id } })
    return res.json({ ok: true })
  } catch (e) {
    return prismaFail(res, e)
  }
})
