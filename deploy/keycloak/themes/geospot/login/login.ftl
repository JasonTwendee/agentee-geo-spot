<!DOCTYPE html>
<html lang="${lang!'vi'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>Đăng nhập GEOSpot</title>
  <link rel="icon" href="${url.resourcesPath}/img/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${url.resourcesPath}/css/geospot.css">
</head>
<body>
  <div class="geo-page">
    <main class="geo-shell">
      <section class="geo-brand" aria-label="GEOSpot">
        <div class="geo-radar" aria-hidden="true"></div>
        <div class="geo-brand-top">
          <span class="geo-mark" aria-hidden="true">
            <svg viewBox="0 0 48 48" role="img" aria-label="GEOSpot">
              <rect width="48" height="48" rx="14" fill="#0e4f45"/>
              <circle cx="24" cy="24" r="11" fill="none" stroke="#ffd02f" stroke-width="3"/>
              <circle cx="24" cy="24" r="4" fill="#ffd02f"/>
              <path d="M24 6.5v5.5M24 36v5.5M6.5 24H12M36 24h5.5" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>
              <path d="M33.5 14.5a13.5 13.5 0 0 1 2.4 4.1" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>
            </svg>
          </span>
          <span class="geo-brand-name">
            <strong>GEOSpot</strong>
            <small>BY AGENTEE</small>
          </span>
        </div>

        <div class="geo-brand-copy">
          <span class="geo-eyebrow">GEO AUDIT PLATFORM</span>
          <h1>Đo mức độ hiện diện của bạn trên AI Search.</h1>
          <p>
            Kiểm toán kỹ thuật D1–D6, đo câu trả lời thật trên ChatGPT / Claude / DeepSeek
            và nhận kế hoạch hành động ưu tiên.
          </p>
          <ul class="geo-points">
            <li><span>01</span> Technical Readiness D1–D6</li>
            <li><span>02</span> AI Visibility trên 3 nền tảng</li>
            <li><span>03</span> Action Plan + báo cáo PDF</li>
          </ul>
        </div>

        <div class="geo-brand-foot">© 2026 Agentee · GEOSpot</div>
      </section>

      <section class="geo-form-panel">
        <div class="geo-form-wrap">
          <div class="geo-mobile-brand">
            <span class="geo-mark geo-mark-sm" aria-hidden="true">
              <svg viewBox="0 0 48 48" role="img" aria-label="GEOSpot">
                <rect width="48" height="48" rx="14" fill="#0e4f45"/>
                <circle cx="24" cy="24" r="11" fill="none" stroke="#ffd02f" stroke-width="3"/>
                <circle cx="24" cy="24" r="4" fill="#ffd02f"/>
                <path d="M24 6.5v5.5M24 36v5.5M6.5 24H12M36 24h5.5" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>
              </svg>
            </span>
            <span><strong>GEOSpot</strong><small>BY AGENTEE</small></span>
          </div>

          <header class="geo-form-head">
            <span class="geo-eyebrow geo-eyebrow-dark">CHÀO MỪNG TRỞ LẠI</span>
            <h2>Đăng nhập GEOSpot</h2>
            <p>Dùng tài khoản tổ chức của bạn để tiếp tục.</p>
          </header>

          <#if messagesPerField.existsError('username','password')>
            <div class="geo-alert" role="alert">
              ${messagesPerField.getFirstError('username','password')}
            </div>
          <#elseif message?has_content>
            <div class="geo-alert geo-alert-${message.type!'info'}" role="alert">
              ${kcSanitize(message.summary)?no_esc}
            </div>
          </#if>

          <#if realm.password>
            <form id="kc-form-login" class="geo-form" action="${url.loginAction}" method="post"
                  onsubmit="document.getElementById('kc-login').disabled = true; return true;">
              <div class="geo-field">
                <label for="username">
                  <#if !realm.loginWithEmailAllowed>
                    ${msg("username")}
                  <#elseif !realm.registrationEmailAsUsername>
                    ${msg("usernameOrEmail")}
                  <#else>
                    ${msg("email")}
                  </#if>
                </label>
                <input id="username" name="username" type="text"
                       value="${(login.username!'')}"
                       placeholder="ban@congty.com"
                       autofocus
                       autocomplete="username"
                       aria-invalid="<#if messagesPerField.existsError('username','password')>true<#else>false</#if>">
              </div>

              <div class="geo-field">
                <div class="geo-label-row">
                  <label for="password">${msg("password")}</label>
                  <#if realm.resetPasswordAllowed>
                    <a href="${url.loginResetCredentialsUrl}" class="geo-link">${msg("doForgotPassword")}</a>
                  </#if>
                </div>
                <div class="geo-password">
                  <input id="password" name="password" type="password"
                         placeholder="Nhập mật khẩu"
                         autocomplete="current-password"
                         aria-invalid="<#if messagesPerField.existsError('username','password')>true<#else>false</#if>">
                  <button type="button" id="pw-toggle" class="geo-pw-toggle" aria-label="Hiện mật khẩu">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.1 12s3.6-6.2 9.9-6.2S21.9 12 21.9 12s-3.6 6.2-9.9 6.2S2.1 12 2.1 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
                  </button>
                </div>
              </div>

              <#if realm.rememberMe && !usernameHidden??>
                <label class="geo-remember">
                  <input type="checkbox" name="rememberMe" <#if login.rememberMe??>checked</#if>>
                  <span>${msg("rememberMe")}</span>
                </label>
              </#if>

              <input type="hidden" id="id-hidden-input" name="credentialId"
                     <#if auth.selectedCredential?has_content>value="${auth.selectedCredential}"</#if>>

              <button id="kc-login" name="login" type="submit" class="geo-submit">
                <span>${msg("doLogIn")}</span>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
            </form>
          </#if>

          <div class="geo-secure">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 8.5V6.8a4.5 4.5 0 0 1 9 0v1.7M4 8.5h12v8H4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
            <span>Đăng nhập được bảo vệ bởi Keycloak</span>
          </div>
        </div>
      </section>
    </main>
  </div>

  <script>
    (function () {
      var toggle = document.getElementById('pw-toggle');
      var password = document.getElementById('password');
      if (!toggle || !password) return;
      toggle.addEventListener('click', function () {
        var show = password.type === 'password';
        password.type = show ? 'text' : 'password';
        toggle.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
        toggle.classList.toggle('is-visible', show);
      });
    })();
  </script>
</body>
</html>
