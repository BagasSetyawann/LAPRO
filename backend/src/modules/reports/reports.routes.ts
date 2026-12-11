import { NextFunction, Request, Response, Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/role';
import { enforceSatkerScope } from '../../middlewares/satkerScope';
import { validateQuery } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/response';
import { ReportsQuery, reportsQuerySchema } from './reports.schema';
import { reportsService } from './reports.service';

const router = Router();
router.use(authenticate, requireRole('admin_kabupaten'), enforceSatkerScope);

router.get('/', validateQuery(reportsQuerySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = req.query as unknown as ReportsQuery;
    const satkerCode = req.user!.satkerCode;

    if (query.format === 'pdf') {
      await reportsService.streamPdf(res, satkerCode, query);
      return;
    }
    if (query.format === 'excel') {
      await reportsService.streamExcel(res, satkerCode, query);
      return;
    }
    if (query.format === 'zip') {
      await reportsService.streamZip(res, satkerCode, query);
      return;
    }

    const summary = await reportsService.getSummary(satkerCode, query);
    sendSuccess(res, summary);
  } catch (err) {
    next(err);
  }
});

export const adminReportRoutes = router;
