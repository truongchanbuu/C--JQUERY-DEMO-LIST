namespace VTTECHDEMO.Models
{
    public class CacheEntry<T>
    {
        public DateTime CachedAt { get; set; } = DateTime.UtcNow;
        public T? Data { get; set; }
    }
}
