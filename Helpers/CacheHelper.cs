using System.Text.Json;
using Microsoft.AspNetCore.Http;
using VTTECHDEMO.Models;

namespace VTTECHDEMO.Helpers
{
    public static class CacheHelper
    {
        public static T? GetCache<T>(ISession session, string key, int minutes = 5)
        {
            var cachedJson = session.GetString(key);
            if (cachedJson == null) return default;

            var cache = JsonSerializer.Deserialize<CacheEntry<T>>(cachedJson);
            if (cache == null || DateTime.UtcNow - cache.CachedAt > TimeSpan.FromMinutes(minutes))
            {
                session.Remove(key);
                return default;
            }

            return cache.Data;
        }

        public static void SetCache<T>(ISession session, string key, T data)
        {
            var entry = new CacheEntry<T> { CachedAt = DateTime.UtcNow, Data = data };
            var json = JsonSerializer.Serialize(entry);
            session.SetString(key, json);
        }
    }
}
