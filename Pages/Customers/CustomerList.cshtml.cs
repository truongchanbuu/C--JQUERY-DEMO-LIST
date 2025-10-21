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

        public async Task<IActionResult> OnPostLoadStats([FromBody] LoadStatsRequest request, [FromQuery] string? filter, [FromQuery] int offset = 0, [FromQuery] int limit = 31, [FromQuery] bool forceRefresh = false)
        {
            var fromDate = DateHelper.ToDate(request.DateFrom);
            var toDate = DateHelper.ToDate(request.DateTo);
            
            if (fromDate == null || toDate == null)
            {
                _logger.LogWarning("❌ Invalid date range - FromDate: {FromDate}, ToDate: {ToDate}", 
                    fromDate?.ToString("yyyy-MM-dd") ?? "NULL", toDate?.ToString("yyyy-MM-dd") ?? "NULL");
                return new JsonResult(new { error = "Invalid date range" });
            }

            var daysDifference = (toDate.Value - fromDate.Value).TotalDays;
            
            if (daysDifference < 0)
            {
                _logger.LogWarning("⚠️ Invalid date range: FromDate > ToDate ({Days} days)", daysDifference);
                return new JsonResult(new { 
                    error = "Invalid date range: Start date cannot be after end date",
                    suggestion = "Please select a valid date range"
                });
            }
            
            if (daysDifference == 0)
            {
                _logger.LogWarning("⚠️ Same date range: FromDate = ToDate ({Days} days)", daysDifference);
                return new JsonResult(new { 
                    error = "Same start and end date detected",
                    suggestion = "Please select a date range with at least 1 day difference"
                });
            }
            
            var totalDays = (int)daysDifference;
            var hasMore = (offset + limit) < totalDays;
            var actualToDate = fromDate.Value.AddDays(Math.Min(limit, totalDays - offset));
            

            var client = ApiClientHelper.CreateClient(HttpContext, _clientFactory);
            var cacheKey = $"Stats_{request.DateFrom}_{request.DateTo}_{offset}_{limit}";

            if (!forceRefresh)
            {
                var cached = CacheHelper.GetCache<object>(HttpContext.Session, cacheKey);
                if (cached != null)
                {
                    return new JsonResult(cached);
                }
            }

            try
            {
                var actualFromDate = fromDate.Value.AddDays(offset);
                var actualToDateStr = actualToDate.ToString("yyyy-MM-dd");
                var actualFromDateStr = actualFromDate.ToString("yyyy-MM-dd");

                var customerTask = client.PostAsJsonAsync("Customer/GetList", new CustomerListRequest { DateFrom = actualFromDateStr, DateTo = actualToDateStr });
                
                var appointmentTask = client.PostAsJsonAsync("Appointment/GetList", new AppointmentListRequest { DateFrom = actualFromDateStr, DateTo = actualToDateStr });
                
                var revenueTask = client.PostAsJsonAsync("Revenue/GetListBySource", new RevenueListRequest { DateFrom = actualFromDateStr, DateTo = actualToDateStr });

                await Task.WhenAll(customerTask, appointmentTask, revenueTask);

                var customerList = await ApiClientHelper.ReadSafeAsync<CustomerList>(customerTask.Result);
                var appointmentList = await ApiClientHelper.ReadSafeAsync<AppointmentList>(appointmentTask.Result);
                var revenueList = await ApiClientHelper.ReadSafeAsync<RevenueList>(revenueTask.Result);

                var totalProfiles = customerList?.TotalDatas ?? 0;
                var totalAppointments = appointmentList?.TotalDatas ?? 0;
                var checkedIn = appointmentList?.Data?.Count(a => a.StatusName?.Contains("Đã Đến", StringComparison.OrdinalIgnoreCase) == true) ?? 0;
                
                var totalRevenue = 0m;
                var newCustRevenue = 0m;
                var totalCost = 0m; 
                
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
                    _logger.LogWarning("Revenue data is null");
                }

                var totalIncome = totalRevenue - totalCost; 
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
                    IncomePercent = totalIncome > 0 ? Math.Round(newCustRevenue * 100m / totalIncome, 2) : 0,
                    // Pagination info
                    HasMore = hasMore,
                    CurrentOffset = offset,
                    NextOffset = hasMore ? offset + limit : offset,
                    TotalDays = totalDays,
                    LoadedDays = Math.Min(limit, totalDays - offset)
                };

                CacheHelper.SetCache(HttpContext.Session, cacheKey, result);
                return new JsonResult(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Exception in OnPostLoadStats");
                return new JsonResult(new { error = ex.Message });
            }
        }

        public async Task<IActionResult> OnPostLoadCustomerList(
            [FromQuery] string? filter,
            [FromBody] CustomerListRequest request,
            [FromQuery] int offset = 0,
            [FromQuery] int limit = 31,
            [FromQuery] bool forceRefresh = false)
        {
            var fromDate = DateHelper.ToDate(request.DateFrom);
            var toDate = DateHelper.ToDate(request.DateTo);
            
            if (fromDate == null || toDate == null)
            {
                _logger.LogWarning("❌ Invalid date range - FromDate: {FromDate}, ToDate: {ToDate}", 
                    fromDate?.ToString("yyyy-MM-dd") ?? "NULL", toDate?.ToString("yyyy-MM-dd") ?? "NULL");
                return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = "Invalid date range" });
            }

            var daysDifference = (toDate.Value - fromDate.Value).TotalDays;
            
            
            if (daysDifference < 0)
            {
                _logger.LogWarning("⚠️ Invalid date range: FromDate > ToDate ({Days} days)", daysDifference);
                return new JsonResult(new { 
                    success = false, 
                    data = new List<Customer>(), 
                    count = 0, 
                    error = "Invalid date range: Start date cannot be after end date",
                    suggestion = "Please select a valid date range"
                });
            }
            
            if (daysDifference == 0)
            {
                _logger.LogWarning("⚠️ Same date range: FromDate = ToDate ({Days} days)", daysDifference);
                return new JsonResult(new { 
                    success = false, 
                    data = new List<Customer>(), 
                    count = 0, 
                    error = "Same start and end date detected",
                    suggestion = "Please select a date range with at least 1 day difference"
                });
            }
            
            var totalDays = (int)daysDifference;
            var hasMore = (offset + limit) < totalDays;
            var actualToDate = fromDate.Value.AddDays(Math.Min(limit, totalDays - offset));
            

            var client = ApiClientHelper.CreateClient(HttpContext, _clientFactory);
            var cacheKey = $"CustomerList_{filter}_{request.DateFrom}_{request.DateTo}_{offset}_{limit}";

            if (!forceRefresh)
            {
                var cached = CacheHelper.GetCache<List<Customer>>(HttpContext.Session, cacheKey);
                if (cached != null)
                {
                    return new JsonResult(new { success = true, data = cached, count = cached.Count, hasMore = hasMore, currentOffset = offset, nextOffset = hasMore ? offset + limit : offset });
                }
            }

            try
            {
                var actualFromDate = fromDate.Value.AddDays(offset);
                var actualToDateStr = actualToDate.ToString("yyyy-MM-dd");
                var actualFromDateStr = actualFromDate.ToString("yyyy-MM-dd");

                var response = await client.PostAsJsonAsync("Customer/GetList", new CustomerListRequest
                {
                    DateFrom = actualFromDateStr,
                    DateTo = actualToDateStr
                });

                

                if (!response.IsSuccessStatusCode)
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    _logger.LogWarning("API call failed: {StatusCode}", response.StatusCode);
                    
                    if (errorContent.Contains("Exceed date range", StringComparison.OrdinalIgnoreCase))
                    {
                        _logger.LogError("API error: Exceed date range");
                        return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = "API Error: Exceed date range", apiResponse = errorContent });
                    }
                    
                    var errorMessage = response.StatusCode switch
                    {
                        System.Net.HttpStatusCode.InternalServerError => "Server đang gặp sự cố. Vui lòng thử lại sau.",
                        System.Net.HttpStatusCode.TooManyRequests => "Quá nhiều yêu cầu. Vui lòng chờ và thử lại.",
                        System.Net.HttpStatusCode.UnsupportedMediaType => "Lỗi định dạng dữ liệu.",
                        _ => $"Lỗi API: {response.StatusCode}"
                    };
                    
                    return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = errorMessage, apiResponse = errorContent });
                }

                var json = await response.Content.ReadAsStringAsync();
                var customerList = JsonSerializer.Deserialize<CustomerList>(json ?? "{}", new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

                if (customerList?.Data == null)
                {
                    _logger.LogWarning("CustomerList.Data is null");
                    return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = "No data received" });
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

                if (result.Count < 1000)
                {
                    CacheHelper.SetCache(HttpContext.Session, cacheKey, result);
                }

                return new JsonResult(new { 
                    success = true, 
                    data = result, 
                    count = result.Count, 
                    hasMore = hasMore, 
                    currentOffset = offset, 
                    nextOffset = hasMore ? offset + limit : offset,
                    totalDays = totalDays,
                    loadedDays = Math.Min(limit, totalDays - offset)
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in OnPostLoadCustomerList for {CacheKey}", cacheKey);
                return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = ex.Message });
            }
        }

        private async Task<IActionResult> LoadStatsChunked(DateTime fromDate, DateTime toDate, bool forceRefresh)
        {
            var client = ApiClientHelper.CreateClient(HttpContext, _clientFactory);
            var cacheKey = $"Stats_Chunked_{fromDate:yyyy-MM-dd}_{toDate:yyyy-MM-dd}";

            if (!forceRefresh)
            {
                var cached = CacheHelper.GetCache<object>(HttpContext.Session, cacheKey);
                if (cached != null)
                {
                    return new JsonResult(cached);
                }
            }

            try
            {
                var allCustomers = new List<Customer>();
                var allAppointments = new List<Appointment>();
                var allRevenues = new List<Revenue>();

                var chunks = DateHelper.SplitDateRangeIntoChunks(fromDate, toDate, 30);

                foreach (var chunk in chunks)
                {
                    try
                    {
                        var customerResponse = await ApiClientHelper.CallApiWithRetry(() => client.PostAsJsonAsync("Customer/GetList", new CustomerListRequest 
                        { 
                            DateFrom = chunk.From.ToString("yyyy-MM-dd"), 
                            DateTo = chunk.To.ToString("yyyy-MM-dd") 
                        }));

                        var appointmentResponse = await ApiClientHelper.CallApiWithRetry(() => client.PostAsJsonAsync("Appointment/GetList", new AppointmentListRequest 
                        { 
                            DateFrom = chunk.From.ToString("yyyy-MM-dd"), 
                            DateTo = chunk.To.ToString("yyyy-MM-dd") 
                        }));

                        var revenueResponse = await ApiClientHelper.CallApiWithRetry(() => client.PostAsJsonAsync("Revenue/GetListBySource", new RevenueListRequest 
                        { 
                            DateFrom = chunk.From.ToString("yyyy-MM-dd"), 
                            DateTo = chunk.To.ToString("yyyy-MM-dd") 
                        }));

                        await Task.Delay(5000);

                        var customerList = await ApiClientHelper.ReadSafeAsync<CustomerList>(customerResponse);
                        var appointmentList = await ApiClientHelper.ReadSafeAsync<AppointmentList>(appointmentResponse);
                        var revenueList = await ApiClientHelper.ReadSafeAsync<RevenueList>(revenueResponse);

                        if (customerList?.Data != null) allCustomers.AddRange(customerList.Data);
                        if (appointmentList?.Data != null) allAppointments.AddRange(appointmentList.Data);
                        if (revenueList?.Data != null) allRevenues.AddRange(revenueList.Data);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Error processing chunk");
                    }
                }

                // Aggregate results
                var totalProfiles = allCustomers.Count;
                var totalAppointments = allAppointments.Count;
                var checkedIn = allAppointments.Count(a => a.StatusName?.Contains("Đã Đến", StringComparison.OrdinalIgnoreCase) == true);
                
                var totalRevenue = allRevenues.Sum(x => x.TotalPaid ?? x.Paid ?? 0m);
                var newCustRevenue = allCustomers
                    .Where(c => c.DateOf?.FirstPaid >= fromDate && c.DateOf?.FirstPaid <= toDate)
                    .Select(c => allRevenues.FirstOrDefault(r => r.CustID == c.ID))
                    .Where(r => r != null)
                    .Sum(r => r!.TotalPaid ?? r!.Paid ?? 0m);

                var result = new
                {
                    ProfileTotal = totalProfiles,
                    CheckedIn = checkedIn,
                    CheckedInPercent = totalAppointments > 0 ? Math.Round(checkedIn * 100m / totalAppointments, 2) : 0,
                    TotalAppointments = totalAppointments,
                    RevenueTotal = totalRevenue,
                    NewCustRevenue = newCustRevenue,
                    NewCustRevenuePercent = totalRevenue > 0 ? Math.Round(newCustRevenue * 100m / totalRevenue, 2) : 0,
                    IncomeTotal = totalRevenue, // Assuming no cost for now
                    NewCustIncome = newCustRevenue,
                    IncomePercent = totalRevenue > 0 ? Math.Round(newCustRevenue * 100m / totalRevenue, 2) : 0,
                    ChunkCount = chunks.Count,
                    TotalDays = (toDate - fromDate).TotalDays
                };

                return new JsonResult(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in LoadStatsChunked");
                return new JsonResult(new { error = ex.Message });
            }
        }

        private async Task<IActionResult> LoadCustomerListChunked(string? filter, DateTime fromDate, DateTime toDate, bool forceRefresh)
        {
            var client = ApiClientHelper.CreateClient(HttpContext, _clientFactory);
            var cacheKey = $"CustomerList_Chunked_{filter}_{fromDate:yyyy-MM-dd}_{toDate:yyyy-MM-dd}";

            if (!forceRefresh)
            {
                var cached = CacheHelper.GetCache<List<Customer>>(HttpContext.Session, cacheKey);
                if (cached != null)
                {
                    return new JsonResult(new { success = true, data = cached, count = cached.Count });
                }
            }

            try
            {
                var allCustomers = new List<Customer>();

                var chunks = DateHelper.SplitDateRangeIntoChunks(fromDate, toDate, 30);

                foreach (var chunk in chunks)
                {
                    try
                    {
                        var response = await ApiClientHelper.CallApiWithRetry(() => client.PostAsJsonAsync("Customer/GetList", new CustomerListRequest
                        {
                            DateFrom = chunk.From.ToString("yyyy-MM-dd"),
                            DateTo = chunk.To.ToString("yyyy-MM-dd")
                        }));

                        if (response.IsSuccessStatusCode)
                        {
                            var json = await response.Content.ReadAsStringAsync();
                            var customerList = JsonSerializer.Deserialize<CustomerList>(json ?? "{}", new JsonSerializerOptions
                            {
                                PropertyNameCaseInsensitive = true
                            });

                            if (customerList?.Data != null)
                            {
                                allCustomers.AddRange(customerList.Data);
                            }
                        }
                        else
                        {
                            _logger.LogWarning("Chunk failed: {StatusCode}", response.StatusCode);
                        }

                        await Task.Delay(5000);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Error processing chunk");
                    }
                }

                // Apply filter to aggregated results
                IEnumerable<Customer> filtered = allCustomers;
                filtered = filter?.ToLower() switch
                {
                    "appointment" => filtered.Where(c => c.DateOf?.LastCheckin >= fromDate && c.DateOf.LastCheckin <= toDate),
                    "service" or "treatment" => filtered.Where(c => c.DateOf?.LastTreatment >= fromDate && c.DateOf.LastTreatment <= toDate),
                    "payment" => filtered.Where(c => c.DateOf?.FirstPaid >= fromDate && c.DateOf.FirstPaid <= toDate),
                    _ => filtered.Where(c => c.CreatedDate >= fromDate && c.CreatedDate <= toDate)
                };

                var result = filtered.ToList();

                return new JsonResult(new { success = true, data = result, count = result.Count, chunkCount = chunks.Count });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in LoadCustomerListChunked");
                return new JsonResult(new { success = false, data = new List<Customer>(), count = 0, error = ex.Message });
            }
        }
    }
}
