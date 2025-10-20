using System.IdentityModel.Tokens.Jwt;
using System.Net.Mime;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Formatters;
using Microsoft.AspNetCore.Mvc.RazorPages;
using VTTECHDEMO.Models;

namespace VTTECHDEMO.Pages.Account
{
    public class LoginModel : PageModel
    {
        private readonly IHttpClientFactory _httpClientFactory;

        public LoginModel(IHttpClientFactory httpClientFactory)
        {
            _httpClientFactory = httpClientFactory;
        }

        [BindProperty] public string Name { get; set; } = "";
        [BindProperty] public string Password { get; set; } = "";
        [BindProperty(SupportsGet = true)] public string? ReturnUrl { get; set; }

        public IActionResult OnGet()
        {
            if (User?.Identity?.IsAuthenticated == true)
            {
                if (!Url.IsLocalUrl(ReturnUrl))
                    ReturnUrl = "/Customers/CustomerList";

                return LocalRedirect(ReturnUrl);
            }

            return Page();
        }

        public async Task<IActionResult> OnPostAsync()
        {
            if (string.IsNullOrWhiteSpace(Name) || string.IsNullOrWhiteSpace(Password))
            {
                ModelState.AddModelError(string.Empty, "Vui lòng nhập tài khoản và mật khẩu.");
                return Page();
            }

            var client = _httpClientFactory.CreateClient("Api");

            var reqObj = new LoginRequest { Name = Name, Password = Password };
            var json = JsonSerializer.Serialize(reqObj);

            using var http = new HttpRequestMessage(HttpMethod.Post, "Client/Autho");
            http.Content = new StringContent(json, Encoding.UTF8, MediaTypeNames.Application.Json);

            var res = await client.SendAsync(http);
            if (!res.IsSuccessStatusCode)
            {
                ModelState.AddModelError(string.Empty, $"Đăng nhập thất bại ({(int)res.StatusCode}).");
                return Page();
            }

            var body = await res.Content.ReadAsStringAsync();
            var auth = JsonSerializer.Deserialize<AuthResponse>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

            if (auth is null || auth.Status != 1 || string.IsNullOrWhiteSpace(auth.Token))
            {
                ModelState.AddModelError(string.Empty, "Sai tài khoản hoặc mật khẩu.");
                return Page();
            }

            HttpContext.Session.SetString("JwtToken", auth.Token);

            int userId = 1; 
            string displayName = Name;

            try
            {
                var handler = new JwtSecurityTokenHandler();
                var jwt = handler.ReadJwtToken(auth.Token);
                Console.WriteLine(jwt);

                var sub = jwt.Claims.FirstOrDefault(c => c.Type == "sub" || c.Type == ClaimTypes.NameIdentifier || c.Type == "userId" || c.Type == "nameid")?.Value;
                if (int.TryParse(sub, out var parsed))
                    userId = parsed;

                var name = jwt.Claims.FirstOrDefault(c => c.Type == "name" || c.Type == ClaimTypes.Name)?.Value;
                if (!string.IsNullOrWhiteSpace(name))
                    displayName = name;
            }
            catch
            {
            }

            HttpContext.Session.SetInt32("UserID", userId);
            HttpContext.Session.SetString("UserName", displayName);

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                new Claim(ClaimTypes.Name, displayName),
                new Claim("jwt", auth.Token)
            };
            var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
            var principal = new ClaimsPrincipal(identity);

            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                principal,
                new AuthenticationProperties
                {
                    IsPersistent = true,
                    ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8)
                });

            return LocalRedirect(ReturnUrl ?? "/Customers/CustomerList");
        }
    }
}
