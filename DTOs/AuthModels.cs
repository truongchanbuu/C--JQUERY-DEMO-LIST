namespace VTTECHDEMO.Models
{
    public class LoginRequest
    {
        public string Name { get; set; } = "";
        public string Password { get; set; } = "";
        public string Type { get; set; } = "web";
    }

    public class AuthResponse
    {
        public int Status { get; set; }
        public string? Token { get; set; }           
        public string? Message { get; set; }
    }
}
