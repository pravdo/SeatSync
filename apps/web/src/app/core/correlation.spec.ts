import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { APP_CONFIG, AppConfig } from "./app-config";
import { CORRELATION_HEADER, CORRELATION_ID, correlationInterceptor } from "./correlation";

describe("correlationInterceptor", () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: APP_CONFIG, useValue: { apiUrl: "https://api.test" } as AppConfig },
        provideHttpClient(withInterceptors([correlationInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it("gives every API request its own ID", () => {
    http.get("https://api.test/booking/me").subscribe();
    http.get("https://api.test/booking/me").subscribe();
    const [a, b] = backend.match("https://api.test/booking/me");
    expect(a.request.headers.get(CORRELATION_HEADER)).toMatch(/^[\w-]{36}$/);
    expect(a.request.headers.get(CORRELATION_HEADER)).not.toBe(
      b.request.headers.get(CORRELATION_HEADER),
    );
  });

  it("reuses an ID set on the request context", () => {
    const context = new HttpContext().set(CORRELATION_ID, "checkout-1");
    http.get("https://api.test/payments/me", { context }).subscribe();
    expect(
      backend.expectOne("https://api.test/payments/me").request.headers.get(CORRELATION_HEADER),
    ).toBe("checkout-1");
  });

  it("leaves other hosts alone, including look-alike domains", () => {
    http.get("https://auth.test/oauth2/token").subscribe();
    http.get("https://api.test.evil.com/x").subscribe();
    expect(
      backend.expectOne("https://auth.test/oauth2/token").request.headers.has(CORRELATION_HEADER),
    ).toBe(false);
    expect(
      backend.expectOne("https://api.test.evil.com/x").request.headers.has(CORRELATION_HEADER),
    ).toBe(false);
  });
});
