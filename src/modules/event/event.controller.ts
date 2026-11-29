import type { NextFunction, Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import { AppError } from "../../utils/AppError";
import { createEventSchema, eventQuerySchema, updateEventSchema } from "./event.schema";
import { eventService } from "./event.service";

interface ReqUser{
    id: number,
    role:string
}

const EventCreateControllerFunction = async (req: Request, res: Response, next:NextFunction) => {
    try {
        const payload = createEventSchema.safeParse(req.body);
        const user = req.user as ReqUser;
        if (!payload.success) {
            throw payload.error;
        }
        const result = await eventService.CreateEventServiceFunction(payload.data, user.id);
        sendResponse(res, {
            statusCode: 201,
            success: true,
            message: "Event created successfully",
            data: result,
        });
    } catch (error: any) {
        next(error)
    }
}
const EventGetControllerFunction = async (req: Request, res: Response, next:NextFunction) => {
    try {
        const { search } = eventQuerySchema.parse(req.query);
        const result = await eventService.GetEventServiceFunction(search);
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: "Events retrieved successfully",
            data: result,
        });
    } catch (error: any) {
        next(error)
    }
}
const EventGetOneControllerFunction = async (req: Request, res: Response, next:NextFunction) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError("Invalid event ID", 400);
        }
        const result = await eventService.GetOneEventServiceFunction(id);
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: "Event retrieved successfully",
            data: result,
        });
    } catch (error: any) {
        next(error)
    }
}
const EventUpdateControllerFunction = async (req: Request,res: Response, next:NextFunction) => {
    try {
        const id = Number(req.params.id);
        const user = req.user as ReqUser;

        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError("Invalid event ID", 400);
        }

        const payload = updateEventSchema.safeParse(req.body);

        if (!payload.success) {
            throw payload.error;
        }

        const result = await eventService.UpdateEventServiceFunction(id, payload.data, user.id);

        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: "Event updated successfully",
            data: result,
        });
    }
    catch (error: any) {
        next(error);
    }
};
const EventDeleteControllerFunction = async (req: Request,res: Response, next:NextFunction) => {
    try {
        const id = Number(req.params.id);
        const user = req.user as ReqUser;

        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError("Invalid event ID", 400);
        }

        await eventService.DeleteEventServiceFunction(id, user.id);

        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: "Event deleted successfully",
            data: null,
        });
    }
    catch (error: any) {
        next(error)
    }
};

export const eventController = {
    EventCreateControllerFunction,
    EventGetControllerFunction,
    EventGetOneControllerFunction,
    EventUpdateControllerFunction,
    EventDeleteControllerFunction
}