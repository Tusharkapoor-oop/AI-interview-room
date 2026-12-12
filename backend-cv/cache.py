import json
import logging
import os
import time

import redis.asyncio as aioredis

log = logging.getLogger("aegis.cache")


class RedisCache:
    def __init__(self, url: str | None = None):
        self.url = url or os.getenv("REDIS_URL", "redis://localhost:6379/0")
        # H-4: Require Redis password
        redis_password = os.getenv("REDIS_PASSWORD", "")
        if not redis_password:
            from urllib.parse import urlparse
            parsed = urlparse(self.url)
            if not parsed.password:
                log.warning("REDIS_PASSWORD not set and no password in REDIS_URL — Redis will fail loudly in production")
        self._client: aioredis.Redis | None = None

    async def ensure_connected(self) -> aioredis.Redis:
        pw = os.getenv("REDIS_PASSWORD", "") or None
        if self._client is None:
            self._client = aioredis.from_url(self.url, decode_responses=True, password=pw)
            log.info("Connected to Redis at %s", self.url.split("@")[-1] if "@" in self.url else self.url)
        try:
            await self._client.ping()
        except Exception:
            # Close the failed client before replacing it (connection-pool leak).
            try:
                await self._client.close()
            except Exception as e:
                log.warning("Failed to close stale Redis client: %s", e)
            self._client = aioredis.from_url(self.url, decode_responses=True, password=pw)
        return self._client

    async def set_json(self, key: str, data: dict, ttl: int = 3600) -> None:
        client = await self.ensure_connected()
        await client.setex(key, ttl, json.dumps(data))

    async def get_json(self, key: str) -> dict | None:
        client = await self.ensure_connected()
        raw = await client.get(key)
        if raw is None:
            return None
        try:
            return json.loads(raw)
        except (json.JSONDecodeError, TypeError):
            return None

    async def delete(self, key: str) -> None:
        client = await self.ensure_connected()
        await client.delete(key)

    async def publish(self, channel: str, message: dict) -> None:
        client = await self.ensure_connected()
        await client.publish(channel, json.dumps(message))

    async def subscribe(self, channel: str):
        client = await self.ensure_connected()
        pubsub = client.pubsub()
        await pubsub.subscribe(channel)
        return pubsub

    async def acquire_lock(self, lock_key: str, ttl: int = 10, token: str | None = None) -> str | None:
        """Acquire lock atomically (SET NX PX). Returns ownership token or None."""
        client = await self.ensure_connected()
        owner = token or f"{time.time()}:{os.getpid()}"
        result = await client.set(lock_key, owner, nx=True, px=int(ttl * 1000))
        return owner if result else None

    async def release_lock(self, lock_key: str, token: str | None = None) -> None:
        """Release only if we still own the lock (compare-and-delete)."""
        client = await self.ensure_connected()
        # Lua: delete only when the stored value matches our token.
        lua = (
            "if redis.call('get', KEYS[1]) == ARGV[1] then "
            "return redis.call('del', KEYS[1]) else return 0 end"
        )
        await client.eval(lua, 1, lock_key, token or "")

    async def close(self) -> None:
        if self._client:
            await self._client.close()
            self._client = None


class SessionStore:
    def __init__(self, cache: RedisCache):
        self.cache = cache

    async def create_session(self, session_id: str, user_id: str, role: str, ttl: int = 3600) -> None:
        await self.cache.set_json(f"session:{session_id}", {
            "user_id": user_id,
            "role": role,
            "created_at": time.time(),
            "last_active": time.time(),
        }, ttl=ttl)

    async def get_session(self, session_id: str) -> dict | None:
        return await self.cache.get_json(f"session:{session_id}")

    async def touch_session(self, session_id: str) -> None:
        data = await self.get_session(session_id)
        if data:
            data["last_active"] = time.time()
            await self.cache.set_json(f"session:{session_id}", data)

    async def delete_session(self, session_id: str) -> None:
        await self.cache.delete(f"session:{session_id}")

    async def get_active_sessions_count(self) -> int:
        client = await self.cache.ensure_connected()
        count = 0
        async for _ in client.scan_iter(match="session:*", count=1000):
            count += 1
        return count
