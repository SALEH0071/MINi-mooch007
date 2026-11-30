#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════
#   MiniMooch — أداة رفع الموقع إلى GitHub (لينكس / كالي لينكس)
#
#   الاستعمال (من جذر الحزمة MiniMooch-v2):
#       chmod +x git-upload.sh
#       ./git-upload.sh https://github.com/USERNAME/REPO.git
#
#   • أول مرة: يهيّئ git ويرفع كل شيء
#   • بعد أي تعديل: أعد تشغيله بلا رابط ويرفع التحديث فقط
#   • الأسرار (site/.env و *.db) مستبعدة تلقائياً — لا تُرفع أبداً
# ═══════════════════════════════════════════════════════════════════
set -euo pipefail

G='\033[1;32m'; Y='\033[1;33m'; R='\033[1;31m'; B='\033[1;36m'; N='\033[0m'
say()  { echo -e "${B}▶${N} $*"; }
ok()   { echo -e "${G}✔${N} $*"; }
warn() { echo -e "${Y}!${N} $*"; }
die()  { echo -e "${R}✘ $*${N}" >&2; exit 1; }

REPO_URL="${1:-}"

# ── 0) نتأكد أننا داخل جذر الحزمة الصحيح ────────────────────────────
[ -d site ] && [ -f site/package.json ] \
  || die "شغّل السكربت من مجلد MiniMooch-v2 (المجلد الذي بداخله site و backend-php-v2)"

echo ""
echo "════════════════════════════════════════════════════"
echo "   MiniMooch → GitHub   ($(date '+%Y-%m-%d %H:%M'))"
echo "════════════════════════════════════════════════════"
echo ""

# ── 1) git مثبّت؟ ────────────────────────────────────────────────────
if ! command -v git >/dev/null 2>&1; then
  warn "git غير مثبّت — سأثبّته الآن (سيُطلب كلمة سر sudo)"
  sudo apt update && sudo apt install -y git
fi
ok "git $(git --version | awk '{print $3}') جاهز"

# ── 2) هوية git (مرة واحدة على الجهاز) ──────────────────────────────
CURRENT_NAME="$(git config --global user.name 2>/dev/null || true)"
CURRENT_EMAIL="$(git config --global user.email 2>/dev/null || true)"
EMAIL_BAD=0
case "$CURRENT_EMAIL" in
  ""|ghp_*|gho_*|ghu_*|ghs_*|ghr_*|github_pat_*) EMAIL_BAD=1 ;;  # خاوي أو رمز PAT بالغلط
  *@*.**) ;;                                                     # بريد سليم
  *) EMAIL_BAD=1 ;;                                              # ليس بريداً
esac
if [ -z "$CURRENT_NAME" ] || [ "$EMAIL_BAD" = "1" ]; then
  if [ "$EMAIL_BAD" = "1" ] && [ -n "$CURRENT_EMAIL" ]; then
    warn "البريد المحفوظ حالياً غير صحيح (يبدو أنه رمز PAT سري وليس بريداً!) — سأستبدله الآن"
  fi
  GIT_NAME="$CURRENT_NAME"   # موجود مسبقاً أو خاوي — دائماً معرّف (مع set -u)
  GIT_EMAIL=""
  if [ -z "$GIT_NAME" ]; then
    warn "أحتاج اسمك وبريدك (سيظهران على GitHub بجانب كل تعديل)"
    read -rp "    اسمك على GitHub: " GIT_NAME
  else
    warn "الاسم محفوظ من قبل (${GIT_NAME}) — باقي فقط البريد الصحيح"
  fi
  while :; do
    read -rp "    بريد حساب GitHub (بحال you@example.com): " GIT_EMAIL
    case "$GIT_EMAIL" in
      ghp_*|gho_*|ghu_*|ghs_*|ghr_*|github_pat_*)
        echo "    ✘ هادا رمز PAT (سر!) ماشي بريد — الرمز ما يُكتبش هنا أبداً."
        echo "      دخل بريد حسابك في GitHub، بحال: you@example.com" ;;
      *@*.*)
        break ;;
      *)
        echo "    ✘ البريد غير صحيح — خاصو يحتوي @ ، بحال: you@example.com" ;;
    esac
  done
  [ -n "$GIT_NAME" ]  && git config --global user.name  "$GIT_NAME"
  git config --global user.email "$GIT_EMAIL"
fi
ok "الهوية: $(git config --global user.name) <$(git config --global user.email)>"

# ── 3) ملف .gitignore في الجذر (يُنشأ إن لم يوجد) ────────────────────
if [ ! -f .gitignore ]; then
  cat > .gitignore <<'MMGIT'
# ═══ أسرار — لا تُرفع إلى GitHub أبداً ═══
.env
.env.*
*.pem
!.env.example

# ═══ الاعتماديات وملفات البناء ═══
node_modules/
.next/
out/
build/
dist/
vendor/

# ═══ قواعد البيانات المحلية (تحوي بيانات وصور المستخدمين) ═══
*.db
*.db-journal
*.sqlite
*.sqlite3

# ═══ السجلات وملفات النظام ═══
*.log
.DS_Store
Thumbs.db
desktop.ini
MMGIT
  ok "أنشأت .gitignore في جذر المشروع"
fi

# ── 4) تهيئة المستودع ────────────────────────────────────────────────
if [ ! -d .git ]; then
  git init -b main 2>/dev/null || { git init; git symbolic-ref HEAD refs/heads/main; }
  ok "مستودع git جديد — الفرع main"
else
  ok "مستودع موجود — رفعة تحديث"
fi

# ── 5) فحص الأمان: الأسرار محمية فعلاً؟ ──────────────────────────────
SECRET_LEAK=0
for f in site/.env .env; do
  if [ -f "$f" ]; then
    if git check-ignore -q "$f"; then
      ok "محمي: $f لن يُرفع أبداً"
    else
      warn "$f غير محمي — أضيفه إلى .gitignore الآن"
      echo "$f" >> .gitignore
      SECRET_LEAK=1
    fi
  fi
done
[ "$SECRET_LEAK" -eq 0 ] || die "أصلح .gitignore ثم أعد تشغيل السكربت"

# ── 6) الرفعة ────────────────────────────────────────────────────────
git add -A

# فحص أخير: هل تسلّل ملف خطير إلى قائمة الرفع؟
LEAKS=$(git diff --cached --name-only | grep -E '(^|/)\.env($|\.)|\.db$|\.sqlite$|node_modules/|\.next/' | grep -v '\.env\.example' || true)
if [ -n "$LEAKS" ]; then
  echo "$LEAKS"
  die "الملفات أعلاه خطرة ولا يجوز رفعها — أضفها إلى .gitignore وأعد المحاولة"
fi

if git diff --cached --quiet --exit-code 2>/dev/null && [ -n "$(git rev-parse HEAD 2>/dev/null || true)" ]; then
  ok "لا تغييرات جديدة — كل شيء مرفوع مسبقاً"
else
  FILES=$(git diff --cached --name-only | wc -l | tr -d ' ')
  git commit -m "MiniMooch v2.3 — site + PHP backend + guides (${FILES} files)"
  ok "تم الحفظ: ${FILES} ملفاً في الرفعة $(git rev-parse --short HEAD)"
fi

# ── 7) المستودع البعيد ───────────────────────────────────────────────
if [ -n "$REPO_URL" ]; then
  if git remote get-url origin >/dev/null 2>&1; then
    git remote set-url origin "$REPO_URL"
  else
    git remote add origin "$REPO_URL"
  fi
fi
REMOTE=$(git remote get-url origin 2>/dev/null || true)
[ -n "$REMOTE" ] || {
  echo ""
  warn "لم أجد رابط مستودع GitHub"
  echo "    1) افتح github.com ← زر + أعلى اليمين ← New repository"
  echo "    2) الاسم: MiniMooch — اختر Private — لا تختر README"
  echo "    3) انسخ الرابط ثم أعد التشغيل هكذا:"
  echo "         ./git-upload.sh https://github.com/USER/MiniMooch.git"
  echo ""
  exit 0
}
ok "المستودع البعيد: $REMOTE"

# ── 8) الرفع ─────────────────────────────────────────────────────────
echo ""
warn "سيُطلب منك الآن التوثيق (أول مرة فقط):"
echo "      Username  ← اسم مستخدم GitHub"
echo "      Password  ← الصق رمز Personal Access Token (وليس كلمة السر!)"
echo "      الرمز من:  github.com ← Settings ← Developer settings ←"
echo "                 Personal access tokens ← Tokens (classic) ←"
echo "                 Generate new token ← علّم repo ← Generate"
echo ""
if git push -u origin main; then
  echo ""
  echo "════════════════════════════════════════════════════"
  ok "تم الرفع بنجاح — افتح المستودع في المتصفح لترى الموقع"
  echo "════════════════════════════════════════════════════"
  echo ""
  echo "  بعد أي تعديل مستقبلاً:  ./git-upload.sh   (بلا رابط)"
  echo ""
else
  RC=$?
  warn "فشل الرفع (رمز $RC)"
  echo "    إن كان المستودع على GitHub غير فارغ (README موجود):"
  echo "        git pull origin main --rebase --allow-unrelated-histories"
  echo "        ثم أعد:  ./git-upload.sh"
  echo "    وإن كان الرمز مرفوضاً: أنشئ PAT جديد بصلاحية repo"
  exit $RC
fi
