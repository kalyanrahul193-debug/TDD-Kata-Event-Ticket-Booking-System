import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { BookingService } from '../services/bookingService';
import { UnauthorizedError } from '../utils/errors';
import { extractRouteParam } from '../utils/validators';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const eventId = extractRouteParam(req.params.id);
      const result = this.bookingService.bookTickets(
        req.user.sub,
        eventId,
        req.body?.tickets
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  addSeats = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      const eventId = extractRouteParam(req.params.id);
      const event = this.bookingService.addSeats(eventId, req.body?.seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  listMyBookings = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const bookings = this.bookingService.getUserBookings(req.user.sub);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  cancel = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const bookingId = extractRouteParam(req.params.id);
      const result = this.bookingService.cancelBooking(req.user.sub, bookingId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
