# Cloudinary image uploads for Vessel

Vessel now uploads listing photos and avatars to Cloudinary instead of Firebase Storage. Firebase Authentication and Firestore remain unchanged.

## Alternatives considered

- **Cloudinary (selected):** direct browser uploads using a restricted unsigned upload preset; returns permanent HTTPS image URLs. Its free plan currently has a 25-credit monthly allowance, so monitor usage.
- **ImageKit:** attractive free allowance (currently advertised as 3 GB media storage and 20 GB monthly bandwidth), but secure browser uploads require a server-generated token/signature using a private key. That requires a backend endpoint and secret management.
- **Uploadcare:** easy uploader and CDN; its free plan is currently limited to personal use and has monthly operation, storage, and traffic caps, so it may not fit a public marketplace.
- **Supabase Storage:** a good alternative if Vessel moves more backend functionality to Supabase; it requires a Supabase project, bucket, policies, and authenticated upload integration.
- **Firebase Storage:** simplest fit with the current Firebase stack, but this project is being moved away from it because the current Firebase plan asks for a billing upgrade.

Provider limits and terms can change. Confirm current allowances before launch.

## One-time Cloudinary setup

1. Create a free account at https://cloudinary.com/users/register/free.
2. Open the Cloudinary Console and copy the **Cloud name**.
3. Open **Settings → Upload → Upload presets**, then create an upload preset.
4. Set **Signing Mode** to **Unsigned**.
5. Restrict the preset to image formats you accept (JPG, JPEG, PNG, WEBP, AVIF), set a maximum file size of 8 MB, disable overwrite, and use unique filenames. If the console permits a fixed folder, use `vessel`; the app additionally sends a per-user folder path.
6. Save the preset and copy its name.
7. In the Google AI Studio / deployment environment for Vessel, add these build-time environment variables:
   - `VITE_CLOUDINARY_CLOUD_NAME` = your Cloudinary cloud name
   - `VITE_CLOUDINARY_UPLOAD_PRESET` = the unsigned preset name
8. Rebuild/redeploy Vessel so Vite includes the new public configuration.

Do **not** add the Cloudinary API secret to the app, GitHub, or any `VITE_` variable. Unsigned presets are public upload endpoints, so restrict file types, size, folder and overwrite behavior in Cloudinary.

## App behavior

- Listing images: maximum 8 MB each.
- Avatar images: maximum 4 MB each.
- Only image MIME types are accepted by the client.
- Uploads return Cloudinary `secure_url` values, which continue to be stored in the existing Firestore listing/profile fields.
- Firebase Auth and Firestore are not changed.
- If the Cloudinary environment variables are missing, the upload UI shows a setup-specific error instead of the Firebase Storage error.

## Verify

After configuring the variables and redeploying:
1. Sign in to Vessel.
2. Open Sell and upload one small JPG or WEBP image.
3. Confirm the preview appears.
4. Publish a test listing and confirm the image is visible in Explore.
