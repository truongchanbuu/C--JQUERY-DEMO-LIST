using System.ComponentModel.DataAnnotations;

public class LoadStatsRequest
{
    [Required]
    public required string DateFrom { get; set; }
    [Required]
    public required string DateTo { get; set; }
}