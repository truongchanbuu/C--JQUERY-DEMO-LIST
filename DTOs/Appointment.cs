namespace VTTECHDEMO.DTOs
{
    public class Appointment
    {
        public int ID { get; set; }
        public string? Code { get; set; }

        public int CustID { get; set; }
        public string? CustCode { get; set; }
        public string? CustName { get; set; }

        public DateTime? DateFrom { get; set; }

        public int StatusID { get; set; }
        public string? StatusName { get; set; }
        public DateTime? StatusTime { get; set; }

        public int IsCancel { get; set; }

        public int BranchID { get; set; }
        public string? BranchName { get; set; }

        public string? Content { get; set; }
        public string? Note { get; set; }
        public string? NoteForBranch { get; set; }

        public int TypeID { get; set; }
        public int TypeDetailID { get; set; }

        public int CreatedBy { get; set; }
        public DateTime? CreatedDate { get; set; }
        public int ModifiedBy { get; set; }
        public DateTime? ModifiedDate { get; set; }

        public int ConsultID { get; set; }
        public int DoctorID { get; set; }
        public int DoctorID2 { get; set; }
        public int AssistantID { get; set; }

        public int RoomID { get; set; }
        public string? Room { get; set; }

        public string? RemindContent { get; set; }

        public string? ServiceCareID { get; set; }
        public string? ServiceCare { get; set; }

        public int ReasonCancelID { get; set; }
        public int State { get; set; }
    }
}
