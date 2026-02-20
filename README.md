# Storage-App

Web Engineering I Projekt. Lager App für Lebensmittel, mit Ort, Menge und Behälter und weiteren Funktionen.

## Documentation

- [API Endpoints](docs/Endpunkte.md)
- [Requirements](docs/Requirements.md)
- [Description](docs/Description.md)

### Technical Documentation

- [Architecture Overview](docs/architecture/README.md) - System architecture, diagrams, and data flows

## Tech Stack

| Layer | Technology |
|-------|------------|
| Runtime | [Bun](https://bun.sh) |
| Backend | [Hono](https://hono.dev) |
| Database | PostgreSQL + [Drizzle ORM](https://orm.drizzle.team) |
| Frontend | TypeScript + Tailwind CSS |
| Auth | JWT + OAuth 2.0 |
| Email | [Resend](https://resend.com) |
| Queue | [RabbitMQ](https://www.rabbitmq.com) (self-hosted) |
| Deployment | [Coolify](https://coolify.io) (self-hosted) |

## Quick Start

```bash
# Install dependencies
bun install

# Set up environment
cp .env.example .env
# Edit .env with your configuration

# Run database migrations
bun run db:migrate

# Start development server
bun run dev
```

## Project Structure

```
Storage-App/
├── apps/
│   ├── backend/          # Hono API server
│   └── mpa-new/          # Frontend (MPA)
├── docs/
│   ├── architecture/     # Architecture documentation
│   └── aws/              # AWS setup guides
└── packages/             # Shared packages
```
