// إعدادات المعرض — عدّل هنا بس. المفتاح هنا هو الـ anon / publishable (عام). متحطش هنا أي مفتاح سري.
window.GALLERY_CONFIG = {
  SUPABASE_URL: 'https://safxjcxsnhylwevcmhyq.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhZnhqY3hzbmh5bHdldmNtaHlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2OTE4NDgsImV4cCI6MjExMzI2Nzg0OH0.pbIwneuWKWEK5kPN2UgtzUC1FJ0-KolLKCl1Cz44dMo',
  // أقصى حجم للملف بالميجا (الخطة المجانية في Supabase = 50)
  MAX_FILE_MB: 50,
  // إجمالي مساحة التخزين بالجيجا (الخطة المجانية في Supabase = 1). غيّره لو رقّيت الخطة.
  STORAGE_LIMIT_GB: 1,
};
