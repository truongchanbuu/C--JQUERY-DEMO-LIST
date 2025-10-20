namespace VTTECHDEMO.Models
{
    public class Revenue
    {
        public int ID { get; set; }
        public string? Code { get; set; }

        public int CustID { get; set; }
        public string? CustCode { get; set; }
        public string? CustName { get; set; }

        public int BranchID { get; set; }
        public string? BranchName { get; set; }

        public string? ServiceName { get; set; }
        public string? ServiceCode { get; set; }

        public decimal? TotalPaid { get; set; }
        public decimal? Paid { get; set; }

        public decimal? Total { get; set; }
        public decimal? Discount { get; set; }

        public DateTime? CreatedDate { get; set; }
        public int CreatedBy { get; set; }

        public DateTime? ModifiedDate { get; set; }
        public int ModifiedBy { get; set; }

        public int State { get; set; }

        // optional extra fields based on variant responses
        public string? PaymentMethod { get; set; }
        public string? Note { get; set; }
        public string? TypeName { get; set; }
        public string? TypeCode { get; set; }
    }
}
