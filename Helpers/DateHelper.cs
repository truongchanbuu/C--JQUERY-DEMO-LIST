using System.Globalization;

public class DateHelper
{
    public static DateTime? ToDate(string? dateString)
    {
        if (string.IsNullOrWhiteSpace(dateString))
            return null;

        dateString = dateString.Trim();

        string[] formats = new[]
        {
            "dd.MM.yyyy",
            "dd/MM/yyyy",
            "dd-MM-yyyy",
            "yyyy-MM-dd",
            "yyyy/MM/dd",
            "MM/dd/yyyy",
            "MM-dd-yyyy",
            "yyyyMMdd"
        };

        if (DateTime.TryParseExact(
                dateString,
                formats,
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out var parsed)
        )
        {
            return parsed;
        }

        if (DateTime.TryParse(dateString, out parsed))
            return parsed;

        return null;
    }
    
    public static DateTime? FromNumDate(int? num)
    {
        if (num == null || num == 0) return null;

        string s = num.Value.ToString();
        if (s.Length != 8) return null;

        if (DateTime.TryParseExact(s, "yyyyMMdd",
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out DateTime parsed)
        )
            return parsed;

        return null;
    }
}