import { z } from 'zod';

export const fields = {
  profile: ['title','subtitle','description','location','email'],
  projects: ['title','subtitle','description','stack','algorithms','repo','live','link'],
  certifications: ['title','subtitle','date','description','link'],
  skills: ['title','subtitle','description'],
  education: ['title','subtitle','date','description'],
  experience: ['title','subtitle','date','description','link'],
  achievements: ['title','subtitle','date','description','link'],
  'social-links': ['title','link'],
  resume: ['title','description'],
  settings: ['title','subtitle','intro','accent','ambient','lighting','graphics','billboard'],
  'world-config': ['title','location','description','hidden'],
  media: ['title','description'],
};
export const categories = Object.keys(fields);
export const mediaCategories = ['projects','certificates','profile','achievements','resume'];
export const mediaCategory = category => category === 'certifications' ? 'certificates' : mediaCategories.includes(category) ? category : null;
export const assetPath = /^media\/(projects|certificates|profile|achievements|resume)\/[a-f0-9-]{36}\.(webp|pdf|png|jpg)$/;
export const idPattern = /^[a-z0-9][a-z0-9-]{0,79}$/;
export const commitPattern = /^[a-f0-9]{40}$/;
export const mediaUrl = (path, owner = false) => `/api/${owner ? 'owner/asset' : 'asset'}/${path.split('/').slice(1).join('/')}`;

const line = z.string().trim().max(300);
const safeUrl = z.string().max(800).refine(value => {
  if (!value) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; }
  catch { return false; }
}, 'Enter an HTTPS URL');
const schema = {
  title: line.min(1), subtitle: line, description: z.string().trim().max(8000),
  stack: line, algorithms: z.string().max(1000), date: line,
  location: line, email: z.union([z.literal(''),z.email().max(254)]),
  repo: safeUrl, link: safeUrl, live: safeUrl,
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  intro: line, billboard: line, ambient: z.enum(['off','on']),
  lighting: z.enum(['golden','night']), graphics: z.enum(['standard','low']),
  hidden: z.boolean(),
};

export function itemSchema(category) {
  return z.strictObject({
    ...Object.fromEntries(fields[category].map(key => [key, key === 'title' ? schema[key] : schema[key].optional()])),
    assets: z.array(z.string().regex(assetPath)).max(12).default([]),
    featured: z.boolean().default(false),
    order: z.number().int().min(0).max(9999).default(0),
  }).superRefine((value, ctx) => {
    const allowed = mediaCategory(category);
    if (category !== 'media' && value.assets.some(path => !allowed || !path.startsWith(`media/${allowed}/`))) {
      ctx.addIssue({code:'custom', message:'Asset belongs to another category'});
    }
    if (category === 'resume' && (value.assets.length !== 1 || !value.assets[0].endsWith('.pdf'))) {
      ctx.addIssue({code:'custom', message:'Attach one résumé PDF'});
    }
    if (new Set(value.assets).size !== value.assets.length) ctx.addIssue({code:'custom',message:'Duplicate attachment'});
  });
}

export function recordsSchema(category) {
  const item = itemSchema(category);
  return z.array(z.strictObject({
    id: z.string().regex(idPattern),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    draft: item.nullable(),
    published: category === 'media' ? z.null() : item.nullable(),
  })).max(120).refine(rows => new Set(rows.map(row => row.id)).size === rows.length && rows.every(row => row.draft || row.published), 'Invalid record IDs or status');
}
export function published(rows) {
  return rows.flatMap(row => row.published ? [{...row.published, id:row.id}] : [])
    .sort((a,b) => a.order - b.order || a.title.localeCompare(b.title));
}
export function canDeliver(data, path) {
  return categories.some(category => category !== 'media' && data[category]?.some(row => row.assets.includes(path)));
}
