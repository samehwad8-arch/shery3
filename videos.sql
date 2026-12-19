-- ======================================================================
-- تفعيل رفع الفيديو — شغّل الملف ده كله مرة واحدة في Supabase > SQL Editor
-- (آمن لو اتشغل أكتر من مرة، ومبيمسحش أي بيانات)
-- ======================================================================

-- 1) الجدول يقبل نوع 'video' (و'image' و'file')
alter table public.media drop constraint if exists media_kind_check;
alter table public.media add constraint media_kind_check check (kind in ('image','video','file'));

-- 2) الـ bucket يقبل أي نوع ملف وأقصى حجم 50MB (الحد في الخطة المجانية)
--    لو رقّيت الخطة وعايز فيديوهات أكبر: غيّر الرقم (بالبايت) وكمان ارفع
--    الحد من Storage > Settings > Global file size limit
update storage.buckets
   set file_size_limit = 52428800,   -- 50 * 1024 * 1024
       allowed_mime_types = null     -- null = أي نوع (صور وفيديو)
 where id = 'media';

-- 3) فهرس يسرّع عرض الصور والفيديوهات
create index if not exists media_kind_idx on public.media (kind, deleted_at, created_at desc);

-- 4) تأكيد إن صلاحيات التخزين موجودة (لو كنت شغّلت schema.sql قبل كده مفيش تغيير)
drop policy if exists "media read" on storage.objects;
create policy "media read" on storage.objects for select to anon using (bucket_id = 'media');
drop policy if exists "media insert" on storage.objects;
create policy "media insert" on storage.objects for insert to anon with check (bucket_id = 'media');
drop policy if exists "media delete" on storage.objects;
create policy "media delete" on storage.objects for delete to anon using (bucket_id = 'media');
