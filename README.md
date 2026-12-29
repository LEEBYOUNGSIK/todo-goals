# 할 일과 목표

일일 할 일을 주간계획과 1년 목표에 연결하고, 주간 진행률을 자동으로 보여주는 앱입니다.
대시보드 메뉴에서는 날짜와 관계없이 전체 항목의 현황을 볼 수 있습니다.
요구사항은 `docs/PRD.md`, 설계는 `docs/PLAN.md`에 있습니다.

## 실행

Node.js 22.12 이상이 필요합니다.

1. `npm install`
2. `.env.example`을 참고해 `.env`에 `MONGODB_URI`와 GitHub 로그인 값을 넣습니다. 삭제와 기간 변경이 트랜잭션을 쓰므로 Atlas나 레플리카 셋이어야 합니다.
3. `npm run dev`를 실행하고 http://localhost:3000 을 엽니다.

데이터는 연결 문자열에 적힌 DB 이름과 관계없이 `todo_goals` DB의 `items` 컬렉션에 저장됩니다. 다른 DB를 쓰려면 `MONGODB_DB`를 지정하세요.

외부 DB 없이 써 보려면 `npm run dev:local`을 실행합니다. 메모리 DB를 쓰므로 종료하면 데이터가 사라집니다. 처음 실행할 때 MongoDB 실행 파일을 내려받습니다.

## GitHub 로그인 설정

1. GitHub의 **Settings → Developer settings → OAuth Apps → New OAuth App**을 엽니다.
2. Homepage URL에 `http://localhost:3000`, Authorization callback URL에 `http://localhost:3000/auth/github/callback`을 넣습니다.
3. 발급된 Client ID와 새로 만든 Client secret을 `.env`의 `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`에 넣고 서버를 다시 시작합니다.

배포할 때는 배포 주소로 OAuth App을 따로 만들고 `APP_URL`에 그 주소를 넣습니다.

### 기존 할 일 옮기기

로그인 기능이 생기기 전의 할 일은 주인이 없어 보이지 않습니다. 앱에서 GitHub로 한 번 로그인한 뒤 옮깁니다.

```
npm run migrate:user-id -- <GitHub username> --dry-run
npm run migrate:user-id -- <GitHub username>
```

`--dry-run`은 건수만 보여줍니다. 주인이 없는 항목만 바꾸므로 다시 실행해도 안전합니다.

## 검사

| 명령 | 내용 |
| --- | --- |
| `npm run typecheck` | 타입 검사 |
| `npm run lint` | 린트 |
| `npm test` | 단위·API 테스트 |
| `npm run test:e2e` | 화면 테스트 (Chrome 필요, 3100 포트 사용) |
| `npm run build` | 프로덕션 빌드 |

모든 테스트는 메모리 DB와 가짜 GitHub만 사용하며 `.env`의 DB나 실제 GitHub에는 접속하지 않습니다.

## 주의

`dev`와 `start`는 이 컴퓨터에서만 접속할 수 있게 `localhost`에 묶여 있습니다. 외부에 배포할 때는 HTTPS를 쓰고 `APP_URL`을 지정하세요.
