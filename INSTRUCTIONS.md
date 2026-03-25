# Nginx NJS Caliper Events Filter & Solace Publisher

## Architecture

```
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│   Client    │ ───> │   Nginx     │ ───> │   Node.js   │ ───> Solace
│             │      │  (njs)      │      │  (backend)  │
└─────────────┘      └─────────────┘      └─────────────┘
```

Nginx handles filtering via njs, Node.js handles the logic using the original TypeScript files converted to JavaScript.

## Files

| File | Description |
|------|-------------|
| `nginx.conf` | Nginx configuration with njs support |
| `filter.js` | NJS script for filtering Caliper events |
| `server.js` | Node.js backend that publishes to Solace |
| `Dockerfile` | Single container with Nginx + Node.js |
| `solace-rest-publisher.ts` | Original Zuplo code (reference) |
| `filter-caliper-events.ts` | Original Zuplo code (reference) |

## Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Build and run
docker build -t nginx-rewrite .
docker run -d \
  --name nginx-rewrite \
  -p 8080:80 \
  -e SOLACE_TOPIC_LOGIN_URL=https://solace.company.com:943/topic/login \
  -e SOLACE_TOPIC_COURSE_URL=https://solace.company.com:943/topic/course \
  -e SOLACE_TOPIC_TASK_URL=https://solace.company.com:943/topic/task \
  -e SOLACE_USERNAME=your_username \
  -e SOLACE_PASSWORD=your_password \
  -e SOLACE_DELIVERY_MODE=direct \
  nginx-rewrite
```

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `SOLACE_TOPIC_LOGIN_URL` | Solace URL for SessionEvent/LoggedIn | `https://solace.company.com:943/topic/login` |
| `SOLACE_TOPIC_COURSE_URL` | Solace URL for ViewEvent/Viewed | `https://solace.company.com:943/topic/course` |
| `SOLACE_TOPIC_TASK_URL` | Solace URL for AssignableEvent/Completed | `https://solace.company.com:943/topic/task` |
| `SOLACE_USERNAME` | Solace Basic Auth username | `admin` |
| `SOLACE_PASSWORD` | Solace Basic Auth password | `password` |
| `SOLACE_DELIVERY_MODE` | Solace delivery mode (default: direct) | `direct` |

## Testing

```bash
# Test with allowed event - SessionEvent/LoggedIn
curl -X POST http://localhost:8080 \
  -H "Content-Type: application/json" \
  -d '{"type":"SessionEvent","action":"LoggedIn","data":[]}'

# Test with allowed event - ViewEvent/Viewed
curl -X POST http://localhost:8080 \
  -H "Content-Type: application/json" \
  -d '{"type":"ViewEvent","action":"Viewed","data":[]}'

# Test with allowed event - AssignableEvent/Completed (nested in data)
curl -X POST http://localhost:8080 \
  -H "Content-Type: application/json" \
  -d '{"type":"SessionEvent","action":"Started","data":[{"type":"AssignableEvent","action":"Completed"}]}'

# Test with blocked event (should return 204 No Content)
curl -X POST http://localhost:8080 \
  -H "Content-Type: application/json" \
  -d '{"type":"SessionEvent","action":"Started","data":[]}'

# Test with invalid JSON (should return 400)
curl -X POST http://localhost:8080 \
  -H "Content-Type: application/json" \
  -d 'not-valid-json'

# Test with empty payload (should return 400)
curl -X POST http://localhost:8080 \
  -H "Content-Type: application/json" \
  -d ''
```

## Response Codes

| Code | Description |
|------|-------------|
| `204` | Event filtered out (not an allowed event type) |
| `400` | Invalid JSON or empty payload |
| `500` | Missing Solace environment variables or publishing error |
| `502` | Solace broker unreachable (network/DNS error) |
| `2xx` | Solace broker response (forwarded) |

## Filter Logic

Events are allowed if they match ANY of these conditions:

1. **Login Event**: `type === "SessionEvent"` AND `action === "LoggedIn"`
2. **Course Access**: `type === "ViewEvent"` AND `action === "Viewed"`
3. **Task Completion**: `data[].type === "AssignableEvent"` AND `data[].action === "Completed"`

All other events return `204 No Content` (silently ignored).

## Docker Compose (Alternative)

You can also use docker-compose for easier management:

```bash
docker compose up --build
```

See `docker-compose.yml` for configuration.