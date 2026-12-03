---
name: commit-push
description: HMCOOP(한국만화인협동조합 홈페이지) 프로젝트에서 변경 사항을 커밋하고 GitHub에 push할 때 사용. 제목은 날짜 버전(MM.DD, 같은 날 두 번째부터 MM.DDA/B/C), 본문은 한글 수정사항 메모. "커밋", "푸시", "올려줘" 같은 요청에 쓴다.
---

# 커밋 + 푸시 (MM.DD 버전 + 한글 메모)

HMCOOP은 HTML/CSS/JS로 된 정적 홈페이지다.
(index, business, portfolio, social, about, contact 페이지 + `css/`, `js/`, `images/`)

## 0. 저장소 확인

```bash
git rev-parse --is-inside-work-tree
git remote -v
```

- git 저장소가 아니면 `git init -b main`을 해도 되는지 먼저 묻는다.
- `origin`이 없으면 사용자에게 GitHub 저장소 주소를 받아 `git remote add origin <주소>`로 연결한다.
  주소를 모르면 커밋까지만 하고 push는 하지 않는다.

## 1. 바뀐 내용 보기

```bash
git status --short
git diff --stat
```

- 비밀 정보 파일(.env, 비밀번호, API 비밀 키 등)이 있으면 올리지 말고 사용자에게 알린다.
- `.claude/settings.local.json`은 올리지 않는다.
- 이미지(`images/`)는 사이트에서 실제로 쓰는 것만 올린다. 아주 큰 파일(수 MB 이상)이 있으면 알려준다.
- 이번 작업과 상관없는 파일이 섞여 있으면 같이 올릴지 물어본다.

## 2. 버전 정하기

오늘 날짜(월.일, 두 자리)로 이미 쓴 제목이 있는지 본다.

```bash
git log --format=%s | grep "^$(date +%m.%d)"
```

| 오늘 커밋 | 제목 |
|---|---|
| 없음 | `12.02` |
| `12.02` 있음 | `12.02A` |
| `12.02A`까지 있음 | `12.02B` |
| `12.02B`까지 있음 | `12.02C` … 차례대로 |

## 3. 메모 쓰기 (한글)

```
12.02A

수정사항
- 무엇을 바꿨는지 한 줄씩
- 파일 이름보다 "사이트에서 무엇이 달라졌는지" 위주로 (예: "포트폴리오 페이지에 작품 3개 추가")
- 이유가 중요하면 괄호로 짧게 덧붙임

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## 4. 커밋하고 올리기

파일은 `git add .` 대신 이름을 하나씩 적어서 올린다.

```bash
git add <파일들>
git commit -F - <<'EOF'
(위 메모)
EOF
git push origin main
git log --oneline -1
```

- 작성자 정보가 없다는 오류가 나면 전역 설정을 확인한다.
  (이름 `jin94436`, 이메일 `jin94436@users.noreply.github.com`)
- `LF will be replaced by CRLF` 경고는 무시해도 된다.
- push가 거절되면 먼저 `git pull --rebase origin main` 후 다시 push한다. 강제 push(`--force`)는 쓰지 않는다.

## 5. 사용자에게 알리기

- 버전(제목)과 메모를 보여준다.
- GitHub Pages로 배포 중이면, 반영까지 1~2분 걸리고 **Ctrl + F5**로 새로고침해야 보일 수 있다고 알린다.
