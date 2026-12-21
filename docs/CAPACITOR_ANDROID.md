# Empacotar para Android com Capacitor (Futuro)

Como o **Boa Pizza Estoque** é uma SPA 100% estática que conversa apenas com o Supabase (e toda a regra de negócio crítica fica no Postgres via RLS e funções SQL), empacotar para Android depois com Capacitor é direto e não exige reescrever o app.

## Passo a passo

1. **Instalar o Capacitor no projeto:**

   ```bash
   npm install @capacitor/core
   npm install -D @capacitor/cli @capacitor/android
   ```

2. **Inicializar a configuração:**

   ```bash
   npx cap init "Boa Pizza Estoque" "br.com.boapizza.estoque" --web-dir dist
   ```

   Isso gera o arquivo `capacitor.config.ts`. Configure `server.androidScheme: 'https'` para evitar problemas com cookies/CORS.

3. **Adicionar a plataforma Android:**

   ```bash
   npx cap add android
   ```

4. **Gerar o build web e sincronizar:**

   ```bash
   npm run build
   npx cap sync android
   ```

5. **Deep links para recuperação de senha (`/redefinir-senha`):**
   - Configure **App Links** no `AndroidManifest.xml` (ex.: `br.com.boapizza.estoque://redefinir-senha` ou domínio HTTPS verificado com `assetlinks.json`).
   - Adicione a URL correspondente em **Supabase → Authentication → URL Configuration → Redirect URLs**.
   - Use `@capacitor/app` (`App.addListener('appUrlOpen', ...)`) para encaminhar o link ao React Router.

6. **Ícone e Splash Screen:**
   - Reaproveite `/public/brand/logo.png` com `@capacitor/assets` (`npx @capacitor/assets generate --android`).

7. **Gerar o APK / AAB no Android Studio:**

   ```bash
   npx cap open android
   ```

   - No Android Studio: **Build → Generate Signed Bundle / APK**.
   - Guarde o arquivo `.jks` (keystore) e as senhas em local seguro e fora do Git.
