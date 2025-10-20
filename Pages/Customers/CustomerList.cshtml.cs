using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using System.Text.Json;
using VTTECHDEMO.DTOs;
using VTTECHDEMO.Models;
using VTTECHDEMO.Helpers;

namespace VTTECHDEMO.Pages.Customers
{
    [Authorize]
    public class CustomerListModel : PageModel
    {
        private readonly IHttpClientFactory _clientFactory;
        private readonly ILogger<CustomerListModel> _logger;

        public CustomerListModel(IHttpClientFactory clientFactory, ILogger<CustomerListModel> logger)
        {
            _clientFactory = clientFactory;
            _logger = logger;
        }

        public async Task<IActionResult> OnPostLoadStats([FromBody] LoadStatsRequest request, [FromQuery] bool forceRefresh = false)
        {
            var client = ApiClientHelper.CreateClient(HttpContext, _clientFactory);
            var cacheKey = $"Stats_{request.DateFrom}_{request.DateTo}";

            // ⚡ Dùng cache nếu còn
            if (!forceRefresh)
            {
                var cached = CacheHelper.GetCache<object>(HttpContext.Session, cacheKey);
                if (cached != null)
                {
                    _logger.LogInformation("⚡ Dùng cache Stats cho {CacheKey}", cacheKey);
                    return new JsonResult(cached);
                }
            }

            try
            {
                var customerTask = client.PostAsJsonAsync("Customer/GetList", new CustomerListRequest { DateFrom = request.DateFrom ?? "", DateTo = request.DateTo ?? "" });
                var appointmentTask = client.PostAsJsonAsync("Appointment/GetList", new AppointmentListRequest { DateFrom = request.DateFrom ?? "", DateTo = request.DateTo ?? "" });
                var revenueTask = client.PostAsJsonAsync("Revenue/GetListBySource", new RevenueListRequest { DateFrom = request.DateFrom ?? "", DateTo = request.DateTo ?? "" });

                await Task.WhenAll(customerTask, appointmentTask, revenueTask);

                // 🔹 Đọc nội dung an toàn
                async Task<T?> ReadSafeAsync<T>(HttpResponseMessage resp)
                {
                    if (!resp.IsSuccessStatusCode) 
                    {
                        _logger.LogWarning("❌ API call failed with status {StatusCode}", resp.StatusCode);
                        return default;
                    }
                    
                    try
                    {
                        var body = await resp.Content.ReadAsStringAsync();
                        _logger.LogDebug("📄 API Response body: {Body}", body);
                        
                        if (string.IsNullOrEmpty(body))
                        {
                            _logger.LogWarning("❌ Empty response body");
                            return default;
                        }
                        
                        return JsonSerializer.Deserialize<T>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                    }
                    catch (JsonException ex)
                    {
                        _logger.LogError(ex, "❌ JSON deserialization error for type {Type}", typeof(T).Name);
                        return default;
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "❌ Error reading response for type {Type}", typeof(T).Name);
                        return default;
                    }
                }

                var customerList = await ReadSafeAsync<CustomerList>(customerTask.Result);
                var appointmentList = await ReadSafeAsync<AppointmentList>(appointmentTask.Result);
                var revenueList = await ReadSafeAsync<RevenueList>(revenueTask.Result);

                var fromDate = DateHelper.ToDate(request.DateFrom);
                var toDate = DateHelper.ToDate(request.DateTo);
                if (fromDate == null || toDate == null)
                    return new JsonResult(new { error = "Invalid date range" });

                var totalProfiles = customerList?.TotalDatas ?? 0;
                var totalAppointments = appointmentList?.TotalDatas ?? 0;
                var checkedIn = appointmentList?.Data?.Count(a => a.StatusName?.Contains("Đã Đến", StringComparison.OrdinalIgnoreCase) == true) ?? 0;
                
                // Handle revenue data safely
                var totalRevenue = 0m;
                var newCustRevenue = 0m;
                
                if (revenueList?.Data != null)
                {
                    totalRevenue = revenueList.Data.Sum(x => x.TotalPaid ?? x.Paid ?? 0m);
                    
                    var newCustomers = customerList?.Data?
                        .Where(c => c.DateOf?.FirstPaid >= fromDate && c.DateOf?.FirstPaid <= toDate)
                        .ToList() ?? new();

                    newCustRevenue = newCustomers
                        .Select(c => revenueList.Data.FirstOrDefault(r => r.CustID == c.ID))
                        .Where(r => r != null)
                        .Sum(r => r!.TotalPaid ?? r!.Paid ?? 0m);
                }
                else
                {
                    _logger.LogWarning("⚠️ Revenue data is null, using default values");
                }

                var totalIncome = totalRevenue; // chưa trừ cost
                var result = new
                {
                    ProfileTotal = totalProfiles,
                    CheckedIn = checkedIn,
                    CheckedInPercent = totalAppointments > 0 ? Math.Round(checkedIn * 100m / totalAppointments, 2) : 0,
                    TotalAppointments = totalAppointments,
                    RevenueTotal = totalRevenue,
                    NewCustRevenue = newCustRevenue,
                    NewCustRevenuePercent = totalRevenue > 0 ? Math.Round(newCustRevenue * 100m / totalRevenue, 2) : 0,
                    IncomeTotal = totalIncome,
                    NewCustIncome = newCustRevenue,
                    IncomePercent = totalIncome > 0 ? Math.Round(newCustRevenue * 100m / totalIncome, 2) : 0
                };

                // ✅ Cache lại
                CacheHelper.SetCache(HttpContext.Session, cacheKey, result);
                _logger.LogInformation("✅ Đã cache Stats {CacheKey}", cacheKey);

                return new JsonResult(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "❌ Lỗi trong OnPostLoadStats");
                return new JsonResult(new { error = ex.Message });
            }
        }

        // =======================
        // 👥 LOAD CUSTOMER LIST
        // =======================
        public async Task<IActionResult> OnPostLoadCustomerList(
            [FromQuery] string? filter,
            [FromBody] CustomerListRequest request,
            [FromQuery] bool forceRefresh = false)
        {
            var client = ApiClientHelper.CreateClient(HttpContext, _clientFactory);
            var cacheKey = $"CustomerList_{filter}_{request.DateFrom}_{request.DateTo}";

            // ⚡ Dùng cache nếu có
            if (!forceRefresh)
            {
                var cached = CacheHelper.GetCache<List<Customer>>(HttpContext.Session, cacheKey);
                if (cached != null)
                {
                    _logger.LogInformation("⚡ Dùng cache CustomerList cho {CacheKey}", cacheKey);
                    _logger.LogInformation("Cached: {cached}", cached.Count);
                    return new JsonResult(new { success = true, data = cached, count = cached.Count });
                }
            }

            try
            {
                // 🔹 Gọi API chính
                var response = await client.PostAsJsonAsync("Customer/GetList", new CustomerListRequest
                {
                    DateFrom = request.DateFrom ?? "",
                    DateTo = request.DateTo ?? ""
                });

                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning("❌ API call failed with status {StatusCode} for {CacheKey}", response.StatusCode, cacheKey);
                    return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = $"API Error: {response.StatusCode}" });
                }

                var json = await response.Content.ReadAsStringAsync();
                var customerList = JsonSerializer.Deserialize<CustomerList>(json ?? "{}", new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

                if (customerList?.Data == null)
                {
                    _logger.LogWarning("❌ CustomerList.Data is null for {CacheKey}", cacheKey);
                    return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = "No data received" });
                }

                // 🔹 Lọc theo filter
                var fromDate = DateHelper.ToDate(request.DateFrom);
                var toDate = DateHelper.ToDate(request.DateTo);
                if (fromDate == null || toDate == null)
                {
                    _logger.LogWarning("❌ Invalid date range for {CacheKey}", cacheKey);
                    return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = "Invalid date range" });
                }

                IEnumerable<Customer> filtered = customerList.Data;
                filtered = filter?.ToLower() switch
                {
                    "appointment" => filtered.Where(c => c.DateOf?.LastCheckin >= fromDate && c.DateOf.LastCheckin <= toDate),
                    "service" or "treatment" => filtered.Where(c => c.DateOf?.LastTreatment >= fromDate && c.DateOf.LastTreatment <= toDate),
                    "payment" => filtered.Where(c => c.DateOf?.FirstPaid >= fromDate && c.DateOf.FirstPaid <= toDate),
                    _ => filtered.Where(c => c.CreatedDate >= fromDate && c.CreatedDate <= toDate)
                };

                var result = filtered.ToList();

                // ✅ Cache kết quả nhẹ
                if (result.Count < 1000)
                {
                    CacheHelper.SetCache(HttpContext.Session, cacheKey, result);
                    _logger.LogInformation("✅ Cached {Count} customers for {CacheKey}", result.Count, cacheKey);
                }

                return new JsonResult(new { success = true, data = result, count = result.Count });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "❌ Lỗi trong OnPostLoadCustomerList cho {CacheKey}", cacheKey);
                return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = ex.Message });
            }
        }
    }
}
