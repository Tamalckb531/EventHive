import type { NextFunction, Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import { loginSchema, signupSchema } from "./auth.schema";
import { authService } from "./auth.service";

const LoginControllerFunction = async (req: Request, res: Response, next:NextFunction) => {
    try {
        const payload = loginSchema.safeParse(req.body);
        if (!payload.success) {
            throw payload.error;
        }
        const result = await authService.LoginServiceFunction(payload.data);
        const data = {
            "token": result.token,
            "user": result.data
        }
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: "Login successful",
            data: data,
        });
    } catch (error: any) {
       next(error);
    }
}

const SignupControllerFunction = async (req: Request, res: Response, next:NextFunction) => {
    try {
        const payload = signupSchema.safeParse(req.body);
        if (!payload.success) {
            throw payload.error;
        }
        const result = await authService.SignupServiceFunction(payload.data);
        sendResponse(res, {
            statusCode: 201,
            success: true,
            message: "User registered successfully",
            data: result.data,
        });
    } catch (error: any) {
       next(error);
    }
}

export const authController = {
    LoginControllerFunction,
    SignupControllerFunction
}