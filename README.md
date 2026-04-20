# mini-url-shortener

Node.js(Express) + SQLite로 만든 아주 작은 URL 단축기입니다.

## 기능

- URL 단축 생성: `POST /api/links`
- 단축 URL 리다이렉트: `GET /:slug`
- 링크 조회/통계: `GET /api/links/:slug`
- 만료 처리(선택): `expiresAt` 또는 `DEFAULT_TTL_DAYS`

## 실행

```bash
npm install
copy .env.example .env
npm run dev
```

서버가 뜨면 `http://localhost:3000/health`로 확인할 수 있습니다.

## API

### 링크 생성

```bash
curl -X POST http://localhost:3000/api/links ^
  -H "content-type: application/json" ^
  -d "{\"url\":\"https://example.com\"}"
```

응답 예시:

```json
{
  "id": "....",
  "slug": "AbC123_",
  "url": "https://example.com",
  "shortUrl": "http://localhost:3000/AbC123_",
  "createdAt": "2026-01-01T00:00:00.000Z",
  "expiresAt": null
}
```

### 리다이렉트

브라우저에서 `shortUrl`로 접속하면 원래 URL로 302 리다이렉트됩니다.

### 통계 조회

```bash
curl http://localhost:3000/api/links/AbC123_
```

## 환경변수

- `PORT`: 서버 포트 (기본 3000)
- `BASE_URL`: 응답에 포함될 shortUrl의 베이스 (기본 `http://localhost:<PORT>`)
- `DB_PATH`: SQLite 파일 경로 (기본 `./data/shortener.db`)
- `DEFAULT_TTL_DAYS`: 기본 만료(일). 비우면 만료 없음

