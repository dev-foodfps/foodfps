# Local Captcha API (lepture/captcha)

This API replaces the CERN captcha integration and uses the Python [`captcha`](https://github.com/lepture/captcha) package to generate image CAPTCHAs.

## Install

```bash
cd captcha_api
pip install -r requirements.txt
```

## Run

```bash
python app.py
```

The API runs on `http://localhost:5000` by default.

## Endpoints

- `GET /captcha/new`
  - Returns `{ captchaId, imageData, expiresIn }`
- `POST /captcha/verify`
  - Body: `{ captchaId, captchaAnswer }`
  - Returns `{ valid: true }` when solved

## Frontend config

Set `VITE_CAPTCHA_API_URL` to your deployed API URL. If unset, the app uses `http://localhost:5000`.
