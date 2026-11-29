import type { NextFunction, Request, Response } from "express";
import {AppError} from "../utils/AppError";
import sendResponse from "../utils/sendResponse";
import { ZodError } from "zod";

const errorMiddleware = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
) => {
    if (err instanceof ZodError) {
        sendResponse(res, {
            statusCode: 400,
            success: false,
            message: "Validation failed",
            errors: err.issues.map((issue) => ({
                field: String(issue.path[0] ?? ""),
                message: issue.message,
            })),
        });
        return;
    }
    const isAppError = err instanceof AppError;
    sendResponse(res, {
        statusCode: isAppError ? err.statusCode : 500,
        success: false,
        message: isAppError? err.message : "Internal Server Error",
    });
    return;
};

export default errorMiddleware;