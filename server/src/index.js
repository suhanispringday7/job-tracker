import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const app = express();
const isProd = process.env.NODE_ENV === 'production';
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
app.set('trust proxy', 1);
app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json());
app.use(cookieParser());

class HttpError extends Error { constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; } }
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) {
    const fields = Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]));
    throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  }
  return r.data;
};
const cookieOpts = { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax', maxAge: 7 * 864e5 };
const publicUser = ({ id, email, name }) => ({ id, email, name });

const auth = wrap(async (req, _res, next) => {
  try {
    const { id } = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw 0;
    req.user = user; next();
  } catch { throw new HttpError(401, 'Please log in to continue.'); }
});

const cred = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(72),
});
app.get('/api/health', (_q, r) => r.json({ ok: true }));
// Homepage route
app.get('/', (_req, res) => {
  res.json({
    message: 'Job Tracker API is running successfully!',
    status: 'OK'
  });
});

app.post('/api/auth/register', wrap(async (req, res) => {
  const d = parse(cred.extend({ name: z.string().trim().min(1, 'Name is required.').max(60) }), req.body);
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw new HttpError(409, 'That email is already registered.', { email: 'Email already in use.' });
  const user = await prisma.user.create({ data: { ...d, password: await bcrypt.hash(d.password, 10) } });
  res.cookie('token', jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' }), cookieOpts);
  res.status(201).json({ user: publicUser(user) });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const d = parse(cred, req.body);
  const user = await prisma.user.findUnique({ where: { email: d.email } });
  if (!user || !(await bcrypt.compare(d.password, user.password))) throw new HttpError(401, 'Incorrect email or password.');
  res.cookie('token', jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' }), cookieOpts);
  res.json({ user: publicUser(user) });
}));
app.post('/api/auth/logout', (_q, res) => { res.clearCookie('token', { ...cookieOpts, maxAge: undefined }); res.status(204).end(); });
app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

const appSchema = z.object({
  company: z.string().trim().min(1, 'Company is required.').max(100),
  role: z.string().trim().min(1, 'Role is required.').max(100),
  status: z.enum(['APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED']).default('APPLIED'),
  link: z.union([z.literal(''), z.string().url('Enter a valid URL.')]).optional().transform((v) => v || null),
});
// Every query includes userId, so users can only touch their own rows.
const own = async (req) => {
  const id = parseInt(req.params.id, 10);
  const row = Number.isInteger(id) && await prisma.application.findFirst({ where: { id, userId: req.user.id } });
  if (!row) throw new HttpError(404, 'Application not found.');
  return row;
};

app.get('/api/applications', auth, wrap(async (req, res) => {
  const q = parse(z.object({
    q: z.string().trim().max(100).optional(),
    status: z.enum(['APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED']).optional().or(z.literal('').transform(() => undefined)),
    sort: z.enum(['newest', 'oldest', 'company']).default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(6),
  }), req.query);
  const where = { userId: req.user.id, ...(q.status && { status: q.status }),
    ...(q.q && { OR: [{ company: { contains: q.q, mode: 'insensitive' } }, { role: { contains: q.q, mode: 'insensitive' } }] }) };
  const orderBy = q.sort === 'company' ? { company: 'asc' } : { createdAt: q.sort === 'oldest' ? 'asc' : 'desc' };
  const [items, total] = await Promise.all([
    prisma.application.findMany({ where, orderBy, skip: (q.page - 1) * q.limit, take: q.limit, include: { notes: { orderBy: { createdAt: 'desc' } } } }),
    prisma.application.count({ where }),
  ]);
  res.json({ items, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}));
app.post('/api/applications', auth, wrap(async (req, res) => {
  const data = parse(appSchema, req.body);
  res.status(201).json(await prisma.application.create({ data: { ...data, userId: req.user.id }, include: { notes: true } }));
}));
app.get('/api/applications/:id', auth, wrap(async (req, res) => {
  const row = await own(req);
  res.json(await prisma.application.findUnique({ where: { id: row.id }, include: { notes: true } }));
}));
app.put('/api/applications/:id', auth, wrap(async (req, res) => {
  const row = await own(req);
  res.json(await prisma.application.update({ where: { id: row.id }, data: parse(appSchema, req.body), include: { notes: true } }));
}));
app.delete('/api/applications/:id', auth, wrap(async (req, res) => {
  const row = await own(req);
  await prisma.application.delete({ where: { id: row.id } });
  res.status(204).end();
}));
app.post('/api/applications/:id/notes', auth, wrap(async (req, res) => {
  const row = await own(req);
  const { text } = parse(z.object({ text: z.string().trim().min(1, 'Note cannot be empty.').max(500) }), req.body);
  res.status(201).json(await prisma.note.create({ data: { text, applicationId: row.id } }));
}));
app.delete('/api/notes/:id', auth, wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const note = Number.isInteger(id) && await prisma.note.findFirst({ where: { id, application: { userId: req.user.id } } });
  if (!note) throw new HttpError(404, 'Note not found.');
  await prisma.note.delete({ where: { id } });
  res.status(204).end();
}));

app.use((_q, _r, next) => next(new HttpError(404, 'Route not found.')));
app.use((err, _req, res, _next) => {          // centralised error handler: no stack traces in responses
  if (err.type === 'entity.parse.failed') err = new HttpError(400, 'Invalid JSON body.');
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong.' : err.message, fields: err.fields });
});
app.listen(process.env.PORT || 4000, () => console.log('API running'));
