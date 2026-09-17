# PDFWorld Django Backend

Production-ready Django REST API backend for PDFWorld with Supabase authentication.

## Architecture

```
Frontend (React/Vite)
    ↓
Supabase Auth
    ↓
JWT Token
    ↓
Django REST API
    ↓
PostgreSQL (Supabase)
```

## Setup

### 1. Create Virtual Environment

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

### 2. Install Dependencies

```bash
pip install -r requirements/development.txt
```

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env with your Supabase credentials
```

### 4. Run Migrations

```bash
python manage.py makemigrations
python manage.py migrate
```

### 5. Create Superuser

```bash
python manage.py createsuperuser
```

### 6. Run Development Server

```bash
python manage.py runserver
```

## API Endpoints

### Health Check (Public)
- `GET /api/health/` - Health check

### Authentication
- `GET /api/auth/me/` - Get current user profile
- `POST /api/auth/verify/` - Verify token validity

### Users
- `GET /api/users/profile/` - Get user profile
- `PUT /api/users/profile/` - Update user profile

### Conversions
- `GET /api/conversions/` - List conversion history
- `GET /api/conversions/:id/` - Get conversion detail
- `DELETE /api/conversions/:id/` - Delete conversion

### Usage
- `GET /api/usage/` - Get usage summary
- `GET /api/usage/history/` - Get usage history

### API Documentation
- `GET /api/docs/` - Swagger UI
- `GET /api/redoc/` - ReDoc
- `GET /api/schema/` - OpenAPI Schema

## Authentication

All protected endpoints require a valid Supabase JWT token in the Authorization header:

```
Authorization: Bearer <SUPABASE_ACCESS_TOKEN>
```

## Development

### Running Tests

```bash
python manage.py test
```

### Linting

```bash
flake8 .
black .
isort .
```

## Production

### Environment Variables

Set the following environment variables:

- `DJANGO_SETTINGS_MODULE=config.settings.production`
- `DJANGO_SECRET_KEY=<random-secret>`
- `DJANGO_DEBUG=False`
- `DJANGO_ALLOWED_HOSTS=<your-domain>`
- `DATABASE_URL=<supabase-postgres-url>`
- `SUPABASE_URL=<supabase-url>`
- `SUPABASE_ANON_KEY=<supabase-anon-key>`
- `SUPABASE_JWT_SECRET=<supabase-jwt-secret>`
- `CORS_ALLOWED_ORIGINS=<frontend-domain>`

### Running with Gunicorn

```bash
gunicorn config.wsgi:application --bind 0.0.0.0:8000
```

## Security

- JWT tokens are validated using Supabase JWT secret
- CORS is configured to allow only specific origins
- HTTPS is enforced in production
- CSRF protection is enabled for cookie-based auth
- Rate limiting is configured per user/anonymous
- Sensitive data is never logged
