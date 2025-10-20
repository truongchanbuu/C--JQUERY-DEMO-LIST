using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace VTTECHDEMO.Pages.Account
{
    public class LogoutModel(ILogger<LogoutModel> logger) : PageModel
    {
        private readonly ILogger<LogoutModel> _logger = logger;

        public async Task<IActionResult> OnGetAsync()
        {
            try
            {
                HttpContext.Session.Clear();
                await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during logout");
                return RedirectToPage("/Index");
            }

            return LocalRedirect("/Account/Login");
        }
    }
}
