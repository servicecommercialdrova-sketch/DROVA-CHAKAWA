# منصة شكاوى DROVA Express (PostgreSQL)

الجداول تُنشأ تلقائيًا عند تشغيل الخادم، فلا تحتاج أي أداة لإدارة القاعدة.

## تشغيل محلي
1. ثبّت Node.js 18 أو أحدث، ووفّر قاعدة PostgreSQL (محلية أو سحابية).
2. انسخ `.env.example` إلى `.env` وضع فيه `DATABASE_URL` (أو حقول DB_) و`ADMIN_PASSWORD`.
3. نفّذ `npm install` ثم `npm start` وافتح http://localhost:3000
   وستظهر صفحة تسجيل الدخول: البريد المسموح هو servicecommercialdrova@gmail.com وكلمة المرور هي ADMIN_PASSWORD.

## النشر على Render (مجاني)
1. أنشئ مستودعًا على GitHub وارفع محتوى المجلد إليه (.gitignore يمنع رفع .env).
2. أنشئ قاعدة PostgreSQL سحابية (مثل Supabase أو Neon) وانسخ رابط الاتصال.
3. في Render: New ثم Web Service، واربط المستودع، واختر الخطة Free.
   Build Command: `npm install` ، Start Command: `npm start`
4. في Environment أضف: DATABASE_URL (رابط القاعدة) وDB_SSL=true وADMIN_PASSWORD.
5. افتح الرابط الذي يعطيك إياه Render.

ملاحظة: الخطة المجانية تُوقف الخدمة بعد 15 دقيقة بلا زيارات، وأول زيارة بعدها تستغرق نحو دقيقة.
