import { type BunFile } from 'bun';
import { serve } from 'bknd/adapter/bun';
import { validateArtwork } from './utils';
import homepage from "./layout/index.html";
import app from "./layout/app.html";

serve({
    port: 3000,
    development: process.env.NODE_ENV === "development",
    onBuilt: async (bkndApp) => {
        // Add custom routes to the Hono server
        const server = bkndApp.server;

        // Serve the main HTML page
        server.get("/", (c) => {
            return c.html(homepage);
        });

        // Serve the app HTML page
        server.get("/app", (c) => {
            return c.html(app);
        });

        // Handle artwork validation
        server.post("/validate", async (c) => {
            try {
                // Get FormData directly from the request
                const formData = await c.req.formData();
                const file = formData.get('file');

                console.log('Received file:', {
                    type: file instanceof File ? file.type : 'not a file',
                    constructor: file?.constructor.name,
                    isBlob: file instanceof Blob,
                    isFile: file instanceof File,
                    name: file instanceof File ? file.name : 'no name'
                });

                if (!file) {
                    console.log('No file received in form data');
                    return c.json(
                        {
                            message: 'No file provided',
                            details: {
                                fileType: 'unknown',
                                requiredWidth: 1200,
                                requiredHeight: 1050,
                                requiredResolution: 300,
                                suggestions: [
                                    'Please select a file to upload',
                                    'Supported formats: AI, PSD, PDF, JPG, PNG, etc.'
                                ]
                            }
                        },
                        400
                    );
                }

                if (!(file instanceof File)) {
                    console.log('File is not a File instance');
                    return c.json(
                        {
                            message: 'Invalid file format',
                            details: {
                                fileType: 'unknown',
                                requiredWidth: 1200,
                                requiredHeight: 1050,
                                requiredResolution: 300,
                                suggestions: [
                                    'The uploaded data is not recognized as a valid file',
                                    'Try a different file or upload method'
                                ]
                            }
                        },
                        400
                    );
                }

                // Pass the File directly to validateArtwork
                // Since File is a Blob which extends BunFile
                const result = await validateArtwork(file as unknown as BunFile);

                if (!result.valid) {
                    console.log('Validation failed:', result.message);
                    return c.json(
                        {
                            message: result.message,
                            details: result.details
                        },
                        400
                    );
                }

                return c.json(
                    {
                        message: 'File is valid',
                        details: result.details
                    },
                    200
                );
            } catch (error) {
                console.error('Error processing file:', error);
                return c.json(
                    {
                        message: 'Error validating file',
                        details: {
                            fileType: 'unknown',
                            requiredWidth: 1200,
                            requiredHeight: 1050,
                            requiredResolution: 300,
                            suggestions: [
                                'An unexpected error occurred while processing your file',
                                'Try a different file or format',
                                'Make sure your file is not corrupted'
                            ]
                        }
                    },
                    500
                );
            }
        });

        // Serve the CSS file
        server.get("/styles.css", async (c) => {
            const file = Bun.file('./styles.css');
            const content = await file.text();
            return c.body(content, 200, {
                'Content-Type': 'text/css'
            });
        });

        // Serve the PDF worker file
        server.get("/pdf.worker.min.js", async (c) => {
            const file = Bun.file('./public/pdf.worker.min.js');
            const content = await file.text();
            return c.body(content, 200, {
                'Content-Type': 'application/javascript'
            });
        });

        // Serve CMaps files with wildcard pattern
        server.get("/cmaps/*", async (c) => {
            const path = c.req.path.replace('/cmaps/', '');
            const file = Bun.file(`./public/cmaps/${path}`);
            if (await file.exists()) {
                const content = await file.arrayBuffer();
                return c.body(content, 200, {
                    'Content-Type': 'application/octet-stream'
                });
            }
            return c.text('Not Found', 404);
        });
    }
});
