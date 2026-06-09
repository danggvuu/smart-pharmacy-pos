import time
import json
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("app.cache")

class InMemoryCache:
    """In-memory fallback cache database with TTL support."""
    def __init__(self):
        self._cache = {}  # key -> (value_str, expire_at)

    def get(self, key: str):
        if key not in self._cache:
            return None
        value_str, expire_at = self._cache[key]
        if time.time() > expire_at:
            del self._cache[key]  # Expired item
            return None
        try:
            return json.loads(value_str)
        except Exception as e:
            logger.error(f"In-Memory Cache load error for key {key}: {e}")
            return None

    def set(self, key: str, value, ttl: int = 60):
        expire_at = time.time() + ttl
        try:
            self._cache[key] = (json.dumps(value, ensure_ascii=False), expire_at)
        except Exception as e:
            logger.error(f"In-Memory Cache dump error for key {key}: {e}")

    def delete(self, key: str):
        if key in self._cache:
            del self._cache[key]

class CacheService:
    """Wrapper cache manager supporting Redis with automated In-memory fallback."""
    def __init__(self):
        self.use_redis = False
        self.redis_client = None
        self.in_memory = InMemoryCache()
        
        try:
            import redis
            # Connect to Redis with a short timeout to prevent startup hangs
            self.redis_client = redis.Redis(host="localhost", port=6379, db=0, socket_timeout=1)
            self.redis_client.ping()
            self.use_redis = True
            logger.info("✓ Connected to Redis successfully. Using Redis for caching.")
        except ImportError:
            logger.warning("Redis python package not installed. Using In-Memory Cache fallback.")
        except Exception as e:
            logger.warning(f"Redis server not running on localhost:6379 ({e}). Using In-Memory Cache fallback.")

    def get(self, key: str):
        if self.use_redis:
            try:
                data = self.redis_client.get(key)
                if data:
                    return json.loads(data.decode("utf-8"))
            except Exception as e:
                logger.error(f"Redis get failed ({e}), falling back to In-Memory.")
                return self.in_memory.get(key)
        return self.in_memory.get(key)

    def set(self, key: str, value, ttl: int = 60):
        if self.use_redis:
            try:
                self.redis_client.setex(key, ttl, json.dumps(value, ensure_ascii=False))
                return
            except Exception as e:
                logger.error(f"Redis setex failed ({e}), falling back to In-Memory.")
                self.in_memory.set(key, value, ttl)
                return
        self.in_memory.set(key, value, ttl)

    def delete(self, key: str):
        if self.use_redis:
            try:
                self.redis_client.delete(key)
                return
            except Exception as e:
                logger.error(f"Redis delete failed ({e}), falling back to In-Memory.")
                self.in_memory.delete(key)
                return
        self.in_memory.delete(key)

# Singleton instance to import across the app
cache_service = CacheService()
