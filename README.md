# otp-lib-ts

Lightweight OTP (One-Time Password) library for TypeScript/Node.js with pluggable storage and delivery.

## Features

- Cryptographically secure numeric OTP generation (`crypto.randomInt`)
- SHA-256 hashed record storage (no plaintext codes persisted)
- One active OTP per login (upsert semantics)
- Configurable TTL and code length
- Pluggable `Repository` and `Sender` interfaces — bring your own storage and delivery
- Zero external dependencies (Node.js built-ins only)

## Install

```bash
npm install @mrmelphin/otp-lib
```

## Quick Start

```typescript
import { OtpService, DEFAULT_CONFIG } from "@mrmelphin/otp-lib";
import type { Repository, Sender } from "@mrmelphin/otp-lib";

// Implement Repository and Sender interfaces for your stack
const repo: Repository = /* your implementation */;
const sender: Sender = /* your implementation */;

const svc = new OtpService(repo, sender, DEFAULT_CONFIG);

// Generate and send OTP
const result = await svc.generate("user@example.com");
if (result.sendError) {
  console.warn("OTP generated but send failed:", result.sendError);
}

// Verify OTP
const valid = await svc.verify("user@example.com", result.code);
if (!valid) {
  throw new Error("Invalid or expired OTP");
}
console.log("OTP verified!");

// Clean up expired records (call periodically)
await svc.cleanExpired();
```

## Configuration

```typescript
import type { OtpConfig } from "@mrmelphin/otp-lib";

const config: OtpConfig = {
  ttl: 10 * 60 * 1000, // 10 minutes (default: 300000 = 5 min)
  otpLength: 8,         // default: 6, minimum: 4
};
```

## Interfaces

### Repository

```typescript
interface Repository {
  upsert(record: OtpRecord): Promise<void>;
  findByOtp(otpHash: string): Promise<OtpRecord | null>;
  deleteByOtpId(otpId: string): Promise<void>;
  deleteExpired(threshold: Date): Promise<void>;
}
```

### Sender

```typescript
interface Sender {
  send(login: string, code: string): Promise<void>;
}
```

## Data Model

```typescript
interface OtpRecord {
  otpId: string;     // SHA-256(login)
  otp: string;       // SHA-256(login + code)
  createdAt: Date;
}
```

## Testing

```bash
npm test
```

## Design Decisions

- **SHA-256 without salt** — OTP codes are short-lived and single-use; the threat model differs from password storage.
- **Lookup by OTP hash** — verification uses `findByOtp(hash)` rather than looking up by login, preventing information leaks about active OTPs.
- **No rollback on send failure** — if sending fails, the record stays; the caller can retry via `generate` (upsert overwrites), and TTL handles expiration.

## License

MIT
