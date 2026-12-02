FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/Podologia.Api/Podologia.Api.csproj src/Podologia.Api/
RUN dotnet restore src/Podologia.Api/Podologia.Api.csproj
COPY src/ src/
RUN dotnet publish src/Podologia.Api/Podologia.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
COPY --from=build /app .
USER $APP_UID
ENTRYPOINT ["dotnet", "Podologia.Api.dll"]
