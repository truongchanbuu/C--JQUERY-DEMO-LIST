public class ApiResponse<T>
{
    public int TotalPages { get; set; }
    public int TotalDatas { get; set; }
    public int PagingNumber { get; set; }
    public int RowInPage { get; set; }
    public List<T> Data { get; set; } = new();
}