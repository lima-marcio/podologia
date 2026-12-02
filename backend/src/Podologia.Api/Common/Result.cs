namespace Podologia.Api.Common;

public enum ErrorKind { Validation, NotFound, Conflict, Forbidden }

public record Error(ErrorKind Kind, string Code, string Message);

public class Result<T>
{
    public T? Value { get; }
    public Error? Error { get; }
    public bool Ok => Error is null;
    private Result(T? value, Error? error) { Value = value; Error = error; }
    public static Result<T> Success(T value) => new(value, null);
    public static Result<T> Fail(ErrorKind kind, string code, string message) => new(default, new Error(kind, code, message));
    public static implicit operator Result<T>(Error e) => new(default, e);
}

public static class ResultHttp
{
    public static IResult ToProblem(this Error e) => e.Kind switch
    {
        ErrorKind.NotFound => Results.NotFound(new { code = e.Code, message = e.Message }),
        ErrorKind.Conflict => Results.Conflict(new { code = e.Code, message = e.Message }),
        ErrorKind.Forbidden => Results.Json(new { code = e.Code, message = e.Message }, statusCode: 403),
        _ => Results.BadRequest(new { code = e.Code, message = e.Message }),
    };

    public static IResult ToHttp<T>(this Result<T> r, Func<T, IResult>? onOk = null)
        => r.Ok ? (onOk?.Invoke(r.Value!) ?? Results.Ok(r.Value)) : r.Error!.ToProblem();
}
