import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db/prisma'
import { prismaFail } from '../lib/prismaError'
import { parsePositiveIntParam } from '../lib/params'

const useYn = z.enum(['Y', 'N'])

const createBody = z.object({
  defectCode: z.string().trim().min(1).max(64),
  defectName: z.string().trim().min(1).max(200),
  defectCategory: z.string().trim().max(100).optional().nullable(),
  severity: z.string().trim().max(20).optional().nullable(),
  useYn: useYn.optional(),
})

const updateBody = createBody.partial()

export const defectTypesRouter = Router()

defectTypesRouter.get('/defect-types', async (_req, res) => {
  try {
    const items = await prisma.defectType.findMany({
      take: 500,
      orderBy: { id: 'desc' },
      select: {
        id: true,
        defectCode: true,
        defectName: true,
        defectCategory: true,
        severity: true,
        useYn: true,
      },
    })
    return res.json({ ok: true, items })
  } catch (e) {
    return prismaFail(res, e)
  }
})

defectTypesRouter.get('/defect-types/:id', async (req, res) => {
  const id = parsePositiveIntParam(req.params.id)
  if (!id) return res.status(400).json({ ok: false, error: 'INVALID_ID' })
  try {
    const item = await prisma.defectType.findUnique({
      where: { id },
      select: {
        id: true,
        defectCode: true,
        defectName: true,
        defectCategory: true,
        severity: true,
        useYn: true,
      },
    })
    if (!item) return res.status(404).json({ ok: false, error: 'NOT_FOUND' })
    return res.json({ ok: true, item })
  } catch (e) {
    return prismaFail(res, e)
  }
})

defectTypesRouter.post('/defect-types', async (req, res) => {
  const parsed = createBody.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ ok: false, error: 'VALIDATION_ERROR', details: parsed.error.flatten() })
  }
  const b = parsed.data
  try {
    const item = await prisma.defectType.create({
      data: {
        defectCode: b.defectCode,
        defectName: b.defectName,
        defectCategory: b.defectCategory ?? undefined,
        severity: b.severity ?? undefined,
        useYn: b.useYn ?? 'Y',
      },
      select: {
        id: true,
        defectCode: true,
        defectName: true,
        defectCategory: true,
        severity: true,
        useYn: true,
      },
    })
    return res.status(201).json({ ok: true, item })
  } catch (e) {
    return prismaFail(res, e)
  }
})

defectTypesRouter.patch('/defect-types/:id', async (req, res) => {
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
      ...(b.defectCode !== undefined ? { defectCode: b.defectCode } : {}),
      ...(b.defectName !== undefined ? { defectName: b.defectName } : {}),
      ...(b.defectCategory !== undefined ? { defectCategory: b.defectCategory } : {}),
      ...(b.severity !== undefined ? { severity: b.severity } : {}),
      ...(b.useYn !== undefined ? { useYn: b.useYn } : {}),
    }
    const item = await prisma.defectType.update({
      where: { id },
      data,
      select: {
        id: true,
        defectCode: true,
        defectName: true,
        defectCategory: true,
        severity: true,
        useYn: true,
      },
    })
    return res.json({ ok: true, item })
  } catch (e) {
    return prismaFail(res, e)
  }
})

defectTypesRouter.delete('/defect-types/:id', async (req, res) => {
  const id = parsePositiveIntParam(req.params.id)
  if (!id) return res.status(400).json({ ok: false, error: 'INVALID_ID' })
  try {
    await prisma.defectType.delete({ where: { id } })
    return res.json({ ok: true })
  } catch (e) {
    return prismaFail(res, e)
  }
})
