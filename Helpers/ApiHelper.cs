using System.Net.Http.Headers;
using System.Text.Json;

public static class ApiClientHelper
{
    public static HttpClient CreateClient(HttpContext context, IHttpClientFactory factory)
    {
        var token = context.Session.GetString("JwtToken");
        var vtCookies = context.Session.GetString("VTTECHCookies");

        var client = factory.CreateClient("Api");
        if (client.BaseAddress == null)
            client.BaseAddress = new Uri("https://apismsvtt.vttechsolution.com/api/");

        if (!string.IsNullOrWhiteSpace(token))
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        client.DefaultRequestHeaders.Remove("Cookie");
        if (!string.IsNullOrWhiteSpace(vtCookies))
            client.DefaultRequestHeaders.Add("Cookie", vtCookies);

        return client;
    }


    public static async Task<ApiResponse<T>?> GetListAsync<T>(
        HttpClient client,
        string endpoint,
        object payload
    )
    {
        var response = await client.PostAsJsonAsync(endpoint, payload);
        if (!response.IsSuccessStatusCode)
            return null; 

        var body = await response.Content.ReadAsStringAsync();
        if (string.IsNullOrWhiteSpace(body))
            return null;

        try
        {
            return JsonSerializer.Deserialize<ApiResponse<T>>(body, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });
        }
        catch
        {
            return null;
        }
    }

    public static async Task<T?>  ReadSafeAsync<T>(HttpResponseMessage resp)
    {
        if (!resp.IsSuccessStatusCode) 
        {
            return default;
        }
        
        try
        {
            var body = await resp.Content.ReadAsStringAsync();

            if (string.IsNullOrEmpty(body))
            {

                return default;
            }
            
            return JsonSerializer.Deserialize<T>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        }
        catch (JsonException ex)
        {
            Console.WriteLine("Json exception: ", ex);
            return default;
        }
        catch (Exception ex)
        {
            Console.WriteLine("Json exception: ", ex);
            return default;
        }
    }

    public static async Task<HttpResponseMessage> CallApiWithRetry(Func<Task<HttpResponseMessage>> apiCall, int maxRetries = 3)
    {
        for (int attempt = 1; attempt <= maxRetries; attempt++)
        {
            try
            {
                var response = await apiCall();
                
                if (response.IsSuccessStatusCode)
                {
                    return response;
                }
                
                if (response.StatusCode == System.Net.HttpStatusCode.TooManyRequests) // 429
                {
                    var waitTime = attempt * 10; // Exponential backoff: 10s, 20s, 30s
                    if (attempt < maxRetries)
                    {
                        await Task.Delay(waitTime * 1000);
                        continue;
                    }
                }
                
                return response;
            }
            catch (Exception ex)
            {
                if (attempt == maxRetries)
                    throw;
                
                await Task.Delay(5000); 
            }
        }
        
        throw new Exception($"API call failed after {maxRetries} attempts");
    }
}
