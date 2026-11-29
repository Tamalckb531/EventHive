import type { NextFunction, Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import { AppError } from "../../utils/AppError";
import { createBookingSchema } from "./booking.schema";
import { bookingsService } from "./booking.service";

interface ReqUser{
    id: number,
    role:string
}

const BookingCreateControllerFunction = async (req: Request, res: Response, next:NextFunction) => {
    try {
        const payload = createBookingSchema.safeParse(req.body);
        const user = req.user as ReqUser;
        if (!payload.success) {
            throw payload.error
        }
        const result = await bookingsService.CreateBookingServiceFunction(payload.data, user.id);
        sendResponse(res, {
            statusCode: 201,
            success: true,
            message: "Tickets booked successfully",
            data: result,
        });
    } catch (error: any) {
        next(error)
    }
}

const BookingsGetControllerFunction = async (req: Request,res: Response, next:NextFunction) => {
    try {
        const user = req.user as ReqUser;

        const result = await bookingsService.GetUserBookingsServiceFunction(user.id);

        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: "Bookings retrieved successfully",
            data: result,
        });
    } catch (error: any) {
        next(error);
    }
};

const BookingCancelControllerFunction = async (req: Request,res: Response, next:NextFunction) => {
    try {
        const id = Number(req.params.id);
        const user = req.user as ReqUser;

        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError("invalid iD", 400);
        }

        const result = await bookingsService.CancelBookingServiceFunction(id,user.id);

        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: "Booking cancelled successfully",
            data: result,
        });
    }
    catch (error: any) {
        next(error);
    }
};

export const bookingsController = {
    BookingCreateControllerFunction,
    BookingsGetControllerFunction,
    BookingCancelControllerFunction
}