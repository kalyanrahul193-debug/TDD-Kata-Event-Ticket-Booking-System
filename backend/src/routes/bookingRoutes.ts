import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/bookingController';

export function createBookingRoutes(
  controller: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/me', controller.listMyBookings);
  router.post('/:id/cancel', controller.cancel);

  return router;
}
