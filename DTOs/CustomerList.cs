namespace VTTECHDEMO.DTOs
{
    public class CustomerList : ApiResponse<Customer>
    {
        public string Filter { get; set; } = "appointment";
    }
}