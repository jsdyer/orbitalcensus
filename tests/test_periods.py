import io
import json
import os
from pathlib import Path
import sys
import unittest
from contextlib import redirect_stdout
from datetime import datetime, timezone
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import periods


class PeriodTests(unittest.TestCase):
    now = datetime(2026,12,12,4,0,tzinfo=timezone.utc)
    def rows(self):
        return [dict(NORAD_CAT_ID=i+432111, OBJECT_TYPE="PAYLOAD", COUNTRY_CODE="CA", LAUNCH_DATE="2008-01-05",
                     MEAN_MOTION="16", EPOCH="2026-12-12 00:00:00.222222", OBJECT_NAME="unpublished") for i in range(40)]

    @patch('periods.MINIMUM',10)
    def test_group_and_validate(self):
        records = self.rows()
        records.append(records[0])
        records[1].update(COUNTRY_CODE=None, LAUNCH_DATE=None, MEAN_MOTION="1")
        records[2].update(EPOCH="2026-10-14 00:00:00")
        result = periods.summarize(records, self.now)
        periods.validate(result, self.now)
        self.assertEqual(result["objects"],39)
        self.assertEqual(result["omitted"],2)
        self.assertEqual(result["rows"],[["?","PAY",0,1440,1],["CA","PAY",2008,90,38]])
        for value in ["unpublished","432111","MEAN_MOTION="]:
            self.assertNotIn(value,json.dumps(result))
        for more in ({"raw":"no"},{"omitted":-1},{"objects":40},{"rows":[["BAD\n","PAY",2008,90,39]]}):
            with self.assertRaises(ValueError):
                periods.validate(dict(result,**more),self.now)
        with self.assertRaises(ValueError):
            periods.validate(result,self.now,result)
        with self.assertRaises(ValueError):
            periods.validate(result,self.now,dict(result,checkedAt="2026-12-11T04:00:00Z",objects=67))

    def test_reject_missing_stale_and_nonfinite_data(self):
        for field,value in [("MEAN_MOTION", "nan"), ("MEAN_MOTION","0"), ("EPOCH", "2026-11-10")]:
            with self.assertRaises(ValueError):
                periods.summarize([dict(row,**{field:value}) for row in self.rows()], self.now)

    def test_no_credential_in_failures_or_redirects(self):
        self.assertIsNone(periods.Stay().redirect_request(None))
        with patch.dict(os.environ,{"SPACETRACK_USERNAME":"tester","SPACETRACK_PASSWORD":"private"}), patch("periods.build_opener") as op:
            op.return_value.open.side_effect=RuntimeError("private")
            with self.assertRaises(SystemExit) as err, redirect_stdout(io.StringIO()) as out:
                periods.download()
            self.assertNotIn("private",out.getvalue()+str(err.exception))
