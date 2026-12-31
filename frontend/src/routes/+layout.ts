export const prerender = true;

// FastAPI's StaticFiles(html=True) resolves /projects/ to projects/index.html.
// Emit directory indexes so direct links and refreshes work in production.
export const trailingSlash = 'always';
