import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/bookingController';
import { EventController } from '../controllers/eventController';
import { requireAdmin } from '../middleware/authMiddleware';

export function createEventRoutes(
  controller: EventController,
  bookingController: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  // Register /search before /:id so Express does not treat "search" as an :id parameter
  router.get('/search', controller.search);
  router.get('/', controller.list);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);
  router.post('/:id/book', bookingController.book);
  router.post('/:id/add-seats', requireAdmin, bookingController.addSeats);

  return router;
}
