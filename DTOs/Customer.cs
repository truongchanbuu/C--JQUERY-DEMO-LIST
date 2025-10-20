using System;
using System.Text.Json.Serialization;

namespace VTTECHDEMO.DTOs
{   
    public class Customer
    {
        public int ID { get; set; }

        public string? Name { get; set; }

        public string? Code { get; set; }

        public string? CodeOld { get; set; }

        public string? DocCode { get; set; }

        public string? Email { get; set; }

        public string? Phone { get; set; }

        
        public string? Phone2 { get; set; }

        public DateTime? Birthday { get; set; }

        public string? Gender { get; set; }

        public string? Address { get; set; }

        public string? Commune { get; set; }

        public string? District { get; set; }

        public string? City { get; set; }

        public CitizenIdentity? CitizenIdentity { get; set; }

        public string? CustomerSource { get; set; }

        public string? CustomerGroup { get; set; }

        public int BranchID { get; set; }

        public DateOf? DateOf { get; set; }

        public int CCStaffID { get; set; }

        public string? CaringStaffCode { get; set; }

        
        public string? MarStaffCode { get; set; }

        public int StaffID { get; set; }

        
        public string? StaffCode { get; set; }

        
        public string? Gclid { get; set; }

        
        public DateTime CreatedDate { get; set; }

        
        public string? CreatedBy { get; set; }

        
        public DateTime ModifiedDate { get; set; }

        
        public string? ModifiedBy { get; set; }

        public int State { get; set; }
    }

    public class CitizenIdentity
    {
        public string? Identity { get; set; }

        public DateTime GrantDate { get; set; }

        public string? IssuedBy { get; set; }
    }

    public class DateOf
    {
        public DateTime FirstPaid { get; set; }

        public DateTime FirstCheckin { get; set; }

        public DateTime FirstTreatment { get; set; }

        public DateTime LastTreatment { get; set; }

        public DateTime LastCheckin { get; set; }
    }
}
