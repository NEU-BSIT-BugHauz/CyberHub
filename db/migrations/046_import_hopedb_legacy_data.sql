-- 046_import_hopedb_legacy_data.sql
-- Import the supplied Hope, Inc. sample dataset into CyberHub's existing schema.
-- This migration deliberately excludes the source DROP/CREATE statements and
-- its alternate audit functions. CyberHub's schema, audit_log and API routes
-- remain authoritative. Existing primary-key rows are never overwritten.
-- New inserts are captured by the existing CyberHub audit triggers.
-- The historical 2020-10-25 sale is retained exactly as supplied.

DO $preflight$
BEGIN
  IF to_regclass('public.employee') IS NULL OR to_regclass('public.department') IS NULL
     OR to_regclass('public.job') IS NULL OR to_regclass('public.jobhistory') IS NULL
     OR to_regclass('public.customer') IS NULL OR to_regclass('public.product') IS NULL
     OR to_regclass('public.sales') IS NULL OR to_regclass('public.salesdetail') IS NULL
     OR to_regclass('public.payment') IS NULL OR to_regclass('public.pricehist') IS NULL THEN
    RAISE EXCEPTION 'HopeDB import stopped: one or more required CyberHub tables are missing.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='salesdetail' AND column_name='unitprice')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='salesdetail' AND column_name='price_effdate') THEN
    RAISE EXCEPTION 'HopeDB import stopped: salesdetail price snapshot columns are missing.';
  END IF;
END;
$preflight$;

-- Import 8 department sample record(s); preserve any existing primary-key row.
INSERT INTO public.department (deptcode, deptname) VALUES ('ACT', 'Accounting'),
															  ('BR1', 'Sales Branch 1'),
															  ('BR2', 'Sales Branch 2'),
															  ('EXC', 'Executive'),
															  ('HRD', 'Human Resource'),
															  ('IT', 'Information Tech'),
															  ('PAY', 'Payroll'), 
															  ('WHS', 'Warehouse') ON CONFLICT DO NOTHING;

-- Import 14 job sample record(s); preserve any existing primary-key row.
INSERT INTO public.job (jobcode, jobdesc) VALUES ('PRES','President') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('VP','Vice president') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('MGR','Manager') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('SA1','Sales Agent 1') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('SA2','Sales Agent 2') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('SPVR','Supervisor') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('CLK1','Clerk 1') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('CLK2','Clerk 2') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('PR1','Programmer 1') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('PR2','Programmer 2') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('ANYS','Analyst') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('ACCT','Accountant') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('WMAN','Warehouse man') ON CONFLICT DO NOTHING;
INSERT INTO public.job (jobcode, jobdesc) VALUES ('HRS','HR Specialist') ON CONFLICT DO NOTHING;

-- Import 32 employee sample record(s); preserve any existing primary-key row.
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00001','Smith', 'John', 'M','1985-02-20','2010-05-11', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00003','Smith', 'Jane', 'F','1990-05-16','2010-05-11', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00005','King', 'Don', 'M','1986-02-14','2010-06-23', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00007','Jenskin', 'Floyd', 'M','1990-02-20','2010-05-30', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00009','Cerudo', 'Bambie', 'F','1983-06-23','2010-05-30', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00011','Davis', 'Tom', 'M','1989-12-16','2010-06-30', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00013','Morris', 'Olive', 'F','1991-07-21','2010-06-30', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00015','Zulueta', 'Maggie', 'F','1990-08-03','2010-07-05', '2011-03-30') ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00017','Celestino', 'Nelia', 'F','1984-10-24','2010-07-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00019','Esperanza', 'Nehemiah', 'M','1982-02-21','2010-07-05', '2014-04-28') ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00021','Manchester', 'Chelie', 'F','1988-12-07','2010-07-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00023','Kline', 'Nicholas', 'M','1992-01-21','2010-07-05', '2010-12-23') ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00025','Macapagal', 'Ivy', 'F','1992-04-30','2010-07-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00027','Blanche', 'Ernest', 'M','1986-12-21','2010-07-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00029','Chua', 'Evangeline', 'F','1989-03-10','2010-07-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00031','Lancaster', 'Greta', 'F','1987-08-17','2010-07-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00033','Parks', 'Nigel', 'M','1993-06-23','2010-07-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00035','Carlston', 'Voltaire', 'F','1985-06-12','2010-07-21', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00037','Silva', 'Yves', 'M','1988-09-21','2010-07-21', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00039','Geisert', 'William', 'M','1980-03-03','2010-07-21', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00041','Darwin', 'Helena', 'F','1978-11-08','2010-09-01', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00043','Love', 'Queen', 'F','1983-11-29','2010-09-01', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00045','Raven', 'Danny', 'M','1984-02-15','2010-12-03', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00047','Devito', 'Clint', 'M','1981-06-07','2010-12-03', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00049','Irving', 'Nancy', 'F','1987-09-19','2010-12-03', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00051','Baltimore', 'Fergie', 'F','1986-10-10','2011-01-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00053','Jones', 'Veronica', 'F','1983-05-01','2011-01-05', '2011-03-30') ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00055','Travis', 'Ursula', 'F','1987-06-07','2011-01-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00057','Orleans', 'Sylvia', 'F','1987-01-28','2011-01-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00059','Sy', 'Alice', 'F','1984-08-13','2011-01-05', '2011-04-20') ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00061','De Leon', 'Girlie', 'F','1983-07-27','2011-01-05', NULL) ON CONFLICT DO NOTHING;
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate) VALUES ('00063','Grant', 'Albert', 'M','1979-05-05','2011-01-05', NULL) ON CONFLICT DO NOTHING;

-- Import 54 jobhistory sample record(s); preserve any existing primary-key row.
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00001','PR1', '2010-05-11', 48000,'IT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00001','PR2', '2010-12-01', 50000,'IT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00003','PR2', '2010-05-11', 50000,'IT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00003','ANYS', '2010-12-01', 55000,'IT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00005','SA1', '2010-06-23', 36000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00005','SA2', '2011-01-02', 38000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00007','ANYS', '2010-05-30', 55000,'IT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00007','MGR', '2011-01-02', 60000,'IT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00007','VP', '2011-03-31', 80000,'IT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00009','ACCT', '2010-05-30', 50000,'ACT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00009','MGR', '2010-12-01', 60000,'ACT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00011','PRES', '2010-06-30', 100000,'EXC') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00013','MGR', '2010-06-30', 60000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00013','VP', '2011-01-02', 80000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00013','VP', '2011-03-01', 80000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00015','SA1', '2010-07-05', 36000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00017','SA1', '2010-07-05', 36000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00017','SPVR', '2011-01-12', 40000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00019','SA1', '2010-07-05', 36000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00019','SA2', '2011-01-12', 38000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00021','SA1', '2010-07-05', 36000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00021','SA2', '2011-01-12', 38000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00023','MGR', '2010-07-05', 60000,'HRD') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00025','SA1', '2010-07-05', 36000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00027','SA1', '2010-07-05', 36000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00027','SA2', '2011-01-12', 38000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00029','SPVR', '2010-07-05', 40000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00029','MGR', '2011-01-02', 60000,'BR1') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00031','WMAN', '2010-07-05', 35000,'WHS') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00031','WMAN', '2011-12-01', 40000,'WHS') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00033','WMAN', '2010-07-05', 35000,'WHS') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00035','ACCT', '2010-07-21', 50000,'PAY') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00037','CLK1', '2010-07-21', 34000,'PAY') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00039','CLK1', '2010-07-21', 34000,'PAY') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00039','CLK2', '2012-06-30', 35000,'EXC') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00041','SPVR', '2010-09-01', 40000,'WHS') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00041','MGR', '2011-06-01', 60000,'WHS') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00043','CLK2', '2010-09-01', 35000,'EXC') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00043','SPVR', '2011-06-01', 35000,'EXC') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00043','SPVR', '2011-01-12', 35000,'HRD') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00045','SPVR', '2010-12-03', 40000,'ACT') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00047','CLK1', '2010-12-03', 34000,'EXC') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00047','CLK2', '2011-01-12', 35000,'HRD') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00049','MGR', '2010-12-03', 60000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00051','SA1', '2011-01-05', 36000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00053','SA1', '2011-01-05', 36000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00055','SA1', '2011-01-05', 36000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00055','SA2', '2011-03-01', 38000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00057','SA1', '2011-01-05', 36000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00057','PR1', '2011-06-01', 48000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00059','SA1', '2011-01-05', 36000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00061','SA1', '2011-01-05', 36000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00063','SA2', '2011-01-05', 38000,'BR2') ON CONFLICT DO NOTHING;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode) VALUES ('00063','SPVR', '2011-06-01', 40000,'BR2') ON CONFLICT DO NOTHING;

-- Import 82 customer sample record(s); preserve any existing primary-key row.
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0001','Globus Medical, Inc', '2560 Gen Armistead Ave Audubon CA 94031', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0002','RF Industries, Inc', '7610 Miramar Rd San Diego, CA 92602', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0003','Trisha Macdowell', '7642 Clairemont Mesa Blvd San Diego CA 90321', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0004','HMS Holdings, Inc', '1000 So Fremont Ave, Suite 225 Alhambara CA 91303', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0005','Christian Andersen', '1120 Lincoln St Suite 809 Sacramento CA 95815', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0006','Astronics, Inc', '2 Orion Aliso Viejo, CA 92656', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0007','Morgan Alegore', '2 Goodyear Irvine, CA 92618', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0008','Abaxis, Inc', '3240 Whipple Rd, Union City, CA 94587', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0009','Landec Corp.', '3603 Haven Avenue Menlo Park, CA 94025', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0010','SMP Corp.', '3718 Northern Long Island NY 12528', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0011','B&G Foods', '4 Gatehall Dr., Ste. 110 Parsippany, NJ 07054', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0012','Dexter Santos', '2739 Rebeiro Ave, Santa Clara, CA 95051', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0013','Health Stream', '209 10th Ave, South Suite 450 Nashville Tennessee', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0014','InSync Training LLC', 'P.O. Box 3122 Roanoke, VA 24015', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0015','Bespoke Education', '8205 Santa Monica Blvd, Suite 365 W HWood CA 90046', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0016','Peri Solutions', '2880 Zanker Road San Jose CA 95101', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0017','Janet Lim', '800 N. State College Blvd. Fullerton, CA 92831', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0018','Nicole Hutchison', '200 Lincoln Ave, Salinas, CA 93901', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0019','Brandon Drucker', '65 West Alisal St., # 101, Salinas, CA 93901', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0020','Eugene Whitaker', '45 Fremont Street, Suite 2000 San Frans, CA 9410', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0021','Touch Suite', '1081 Holland Dr. Boca Raton, FL 33487', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0022','CallFire', '1410 2nd St., Suite 200 Santa Monica, CA 90401', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0023','ISBX Corp', '3415 S. Sepulveda Blvd. 1250 Los Angeles, CA 90034', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0024','Factual', '1999 Avenue of the Stars Los Angeles, CA 90067 ', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0025','Predixion', '31910 Del Obispo San Juan Capistrano, CA 92675', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0026','Datapop', '5762 W Jefferson Blvd, Los Angeles, CA 90016', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0027','SA Photonics, Inc', '130 Knowles Dr, Los Gatos, CA 95032', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0028','Acumen Bldg Entp', '7770 Pardee Lane, Ste. 200 Oakland, CA 94621', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0029','IMCorp', '50 Utopia Road Manchester, CT 06042', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0030','Brady and Assoc.', '3710 Ruffin Rd, San Diego, CA 90401', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0031','Yello Hammer LLC', '111 W 28th St, New York, NY 10001', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0032','Conductor', '2 Park Ave, New York, NY 10016', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0033','Quantum Networks', '323 West 39th Street 11th Flr NY 10018', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0034','Refinery29', '225 Broadway NY 10007', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0035','Gravity Media', '104 W 27th St #11d NY 10001', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0036','Regal wings', '244 Fifth Avenue, Suite 200 New York, NY 10001', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0037','33Across', '229 W 28th St, New York, NY 10001', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0038','RCS Capital', '405 Park Avenue New York, NY 1002', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0039','OnDeck', '1400 Broadway, 25th Floor, New York, NY 10001', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0040','Optimatic Media, Inc', '54 West 40th St., 7th Floor, New York, NY 10018', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0041','James Underwood', '450 West 33rd Street New York, NY 10018', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0042','Charles Silverstone', '1335 Ave of the Americas, New York, NY 10019', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0043','Nea Sanchez', '371 7th Ave, New York, NY 10001', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0044','Tracy Lambert', '234 W 42nd St, New York, NY 10036', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0045','Peter Charlestone', '342 W 40th St, New York, NY 10018', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0046','Oxford Academy', '5172 Orange Ave, Cypress, CA 90630', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0047','Whitney High Sch', '16800 Shoemaker Ave, Cerritos, CA 90703', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0048','Pacfic Collegiate', '255 Swift St, Santa Cruz, CA 95060', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0049','KIPP San Jose', '1790 Educational Park Dr, San Jose, CA 95133', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0050','The Preuss School', '9500 Gilman Dr Mc 0536, La Jolla, CA 92093', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0051','American Indian Sch', '3637 Magee Ave, Oakland, CA 94619', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0052','Lowell High School', '1101 Eucalyptus Dr, San Francisco, CA 94132', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0053','University HSchool', '2611 East Matoian M/S Uh134, Fresno, CA 93740', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0054','Hawthorne Academy', '4467 West Broadway, Hawthorne, CA 90250', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0055','Lennox Academy', '11036 Hawthorne Blvd, Lennox, CA 90304', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0056','Manhasset School', '200 Memorial Place Manhasset, NY 11030', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0057','Pittsford High Sch', '55 Sutherland St Pittsford, NY 14534', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0058','Jericho High School', '99 Cedar Swamp Rd, Jericho, NY 11753', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0059','Stuyvesant High', '345 Chambers St, New York, NY 10282', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0060','Rye High School', 'Parsons St, Rye, NY 10580', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0061','Brooklyn High', '29 Ft Greene Place, Brooklyn, NY 11217', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0062','Brooklyn Latin Sch', '325 Bushwick Ave, Brooklyn, NY 11206', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0063','Bronx Science High', '75 West 205Th St Bronx, NY 10468', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0064','Staten Island High', '485 Clawson St, Staten Island, NY 10306', '30D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0065','Yonkers Middle High', '150 Rockland Ave, Yonkers, NY 10705', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0066','Helen Strong', '800 S Main StTulelake, CA 96134', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0067','Gay Rose Silva', '575 3rd St Napa, CA 94559', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0068','William Pichler', '1121 L St #407 Sacramento, CA 95814', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0069','Terrance Nitz', '23200 Pacific Coast Hwy Malibu, CA 90265', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0070','Errol Atanacio', '300 Capitol Mall #555 Sacramento, CA 95814', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0071','Chuck Jones', '163 W 125th St New York, NY 10027', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0072','Menchu Palmores', '600 College Ave Montour Falls, NY 14865', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0073','Princess Ann White', '109 S Union St #411 Rochester, NY 14607', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0074','Florence Black', '450 S Salina St Syracuse, NY 13202', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0075','Jeremy Irons', '3357 US Highway 9w Highland, NY 12528', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0076','Braddy Banks', '1424 Fulton St Brooklyn, NY 11216', 'COD') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0077','Office NY Tech Serv', 'State Capitol Empire State Plaza NY 10027', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0078','FDA New York', '158-15 Liberty Ave., Jamaica, NY 12528', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0079','Social Sec Admn NY', '123 William St, New York, NY 10038', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0080','Social Sec Admn CA', '3836 Wilshire Blvd, Los Angeles, CA 90010', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0081','Dept Food and Agri', '220 N Street Sacramento, CA 95814', '45D') ON CONFLICT DO NOTHING;
INSERT INTO public.customer (custno, custname, address, payterm) VALUES ('C0082','California Dept Tech', '1325 J St Suite 1600 Sacramento CA 95814', '45D') ON CONFLICT DO NOTHING;

-- Import 57 product sample record(s); preserve any existing primary-key row.
INSERT INTO public.product (prodcode, description, unit) VALUES ('AD0001','Toshiba Canvio 1 TB', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AD0002','WD Ultra 1TB ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AD0003','Seagate Bracuda 1TB ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AD0004','Transcend 1 TB ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AK0001','HP Pavilion DV6000', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AK0002','Micro Innovations Kb', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AK0003','Steel APEX GAMING KB', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AM0001','MS Wireless Mouse', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AM0002','LOGITECH 910-002696', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AM0003','IMICRO KB-IM8911U', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AM0004','STEEL Rival Mouse', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AM0005','Logitech M500 USB', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AP0001','HDMI Pocket Proj', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AP0002','InFocus IN112 Proj', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('AP0003','ViewSonic Projector', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MD0001','ASUS VS228H-P 22-In', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MD0002','ViewSonic VA2446M', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MD0003','Dell UltrShrp U2412M', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MD0004','Acer S231HL BBID 23', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MD0005','Apple Dsplay MC914', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MD0006','Asus VE228H 21.5', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MP0001','Apple iPhone 4 16GB ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MP0002','Apple iPhone 3G', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MP0003','SAMSUNG GALAXY S4 ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('MP0004','SAMSUNG GALAXY S3', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NB0001','Dell Inspiron Laptop', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NB0002','ASUS Tformer Book', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NB0003','Acer C720 Chrome', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NB0004','HP Chromebook 11', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NB0005','Apple Mac Pro Laptop', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NH0001','NETGEAR ProSAFE 5-Port ', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NH0002','TP-LINK  1000Mbps', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NH0003','Cisco 24-P G Switch ', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NT0001','Apple iPad Retna 16G', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NT0002','Apple iPad 2 MC769LL', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NT0003','Apple iPad Mini ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NT0004','Samsung Galaxy Tab3 ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NT0005','Samsung Glaxy Tab32G', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('NT0006','DrgonTouch 7B 2Core ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PA0001','MS Ofc Business 2013', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PA0002','Office Mac Home 2011', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PC0001','CyberpowerPC Gamer', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PC0002','Dell 745 Opti Desk', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PC0003','Dell Inspiron Desk', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PC0004','Dell Inspiron 660', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PF0001','Win7 Pro SP1 64bit ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PF0002','Win7 Home Pre SP1 64', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PF0003','Mac OS X ver 10.6.3', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PF0004','Windows 8.1 64-Bit ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PF0005','Windows 8 Pro ', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PF0006','RED HAT Prof Edition', 'ea') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PR0001','Epson Expression ', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PR0002','Canon PIXMA MX922 ', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PR0003','HP Envy 4500 Wireles', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PS0001','VirServ 12Core 128GB', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PS0002','Ms WinServer 2012', 'pc') ON CONFLICT DO NOTHING;
INSERT INTO public.product (prodcode, description, unit) VALUES ('PS0003','Cisco Virt Hardware', 'pc') ON CONFLICT DO NOTHING;

-- Import 124 sales sample record(s); preserve any existing primary-key row.
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000001','2010-06-27', 'C0001', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000002','2010-07-05', 'C0003', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000003','2010-07-05', 'C0002', '00015') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000004','2010-07-07', 'C0004', '00017') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000005','2010-07-09', 'C0005', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000006','2010-07-07', 'C0001', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000007','2010-07-07', 'C0002', '00015') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000008','2010-07-10', 'C0006', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000009','2010-07-10', 'C0007', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000010','2010-07-10', 'C0008', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000011','2010-07-10', 'C0009', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000012','2010-07-12', 'C0004', '00017') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000013','2010-07-12', 'C0010', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000014','2010-07-12', 'C0011', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000015','2010-07-12', 'C0012', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000016','2010-07-12', 'C0013', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000017','2010-07-12', 'C0001', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000018','2010-07-13', 'C0006', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000019','2010-08-01', 'C0014', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000020','2010-08-05', 'C0007', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000021','2010-08-05', 'C0015', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000022','2010-08-10', 'C0016', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000023','2010-08-10', 'C0017', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000024','2010-08-10', 'C0018', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000025','2010-08-10', 'C0019', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000026','2010-08-12', 'C0011', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000027','2010-08-30', 'C0009', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000028','2010-08-30', 'C0008', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000029','2010-09-05', 'C0002', '00015') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000030','2010-09-05', 'C0010', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000031','2010-09-05', 'C0005', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000032','2010-09-05', 'C0014', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000033','2010-09-06', 'C0012', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000034','2010-09-06', 'C0018', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000035','2010-09-10', 'C0021', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000036','2010-09-10', 'C0022', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000037','2010-09-23', 'C0023', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000038','2010-09-23', 'C0024', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000039','2010-09-23', 'C0025', '00015') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000040','2010-10-05', 'C0021', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000041','2010-10-05', 'C0023', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000042','2020-10-25', 'C0026', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000043','2010-10-27', 'C0027', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000044','2010-11-09', 'C0028', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000045','2010-11-10', 'C0029', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000046','2010-11-20', 'C0030', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000047','2010-11-20', 'C0023', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000048','2010-12-05', 'C0026', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000049','2010-12-10', 'C0007', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000050','2010-12-10', 'C0003', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000051','2010-12-10', 'C0011', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000052','2011-01-10', 'C0031', '00051') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000053','2011-01-10', 'C0032', '00051') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000054','2011-01-10', 'C0033', '00051') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000055','2011-01-10', 'C0034', '00053') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000056','2011-01-10', 'C0035', '00055') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000057','2011-01-10', 'C0036', '00055') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000058','2011-01-10', 'C0029', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000059','2011-01-10', 'C0022', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000060','2011-01-10', 'C0026', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000061','2011-01-10', 'C0027', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000062','2011-01-10', 'C0013', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000063','2011-01-10', 'C0016', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000064','2011-01-17', 'C0037', '00057') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000065','2011-01-17', 'C0038', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000066','2011-01-17', 'C0039', '00061') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000067','2011-01-17', 'C0040', '00063') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000068','2011-01-20', 'C0041', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000069','2011-01-20', 'C0042', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000070','2011-01-25', 'C0043', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000071','2011-01-25', 'C0044', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000072','2011-01-25', 'C0045', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000073','2011-02-01', 'C0046', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000074','2011-02-01', 'C0047', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000075','2011-02-01', 'C0048', '00017') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000076','2011-02-02', 'C0045', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000077','2011-02-02', 'C0044', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000078','2011-02-07', 'C0035', '00055') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000079','2011-02-07', 'C0036', '00055') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000080','2011-02-07', 'C0040', '00063') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000081','2011-02-10', 'C0049', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000082','2011-02-10', 'C0050', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000083','2011-02-12', 'C0032', '00051') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000084','2011-02-12', 'C0033', '00051') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000085','2011-02-15', 'C0051', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000086','2011-02-15', 'C0052', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000087','2011-02-20', 'C0053', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000088','2011-02-20', 'C0054', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000089','2011-02-20', 'C0055', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000090','2011-03-02', 'C0056', '00051') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000091','2011-03-02', 'C0057', '00053') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000092','2011-03-02', 'C0058', '00053') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000093','2011-03-02', 'C0059', '00055') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000094','2011-03-02', 'C0060', '00051') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000095','2011-03-05', 'C0050', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000096','2011-03-05', 'C0051', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000097','2011-03-05', 'C0052', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000098','2011-03-05', 'C0055', '00021') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000099','2011-03-13', 'C0061', '00057') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000100','2011-03-13', 'C0062', '00057') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000101','2011-03-13', 'C0063', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000102','2011-03-21', 'C0064', '00063') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000103','2011-03-21', 'C0065', '00057') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000104','2011-03-30', 'C0009', '00005') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000105','2011-03-30', 'C0010', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000106','2011-03-30', 'C0022', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000107','2011-03-30', 'C0013', '00027') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000108','2011-04-07', 'C0066', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000109','2011-04-07', 'C0067', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000110','2011-04-07', 'C0068', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000111','2011-04-07', 'C0069', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000112','2011-04-07', 'C0070', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000113','2011-04-07', 'C0071', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000114','2011-04-07', 'C0072', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000115','2011-04-07', 'C0073', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000116','2011-04-07', 'C0074', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000117','2011-04-07', 'C0075', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000118','2011-04-07', 'C0076', '00059') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000119','2011-04-10', 'C0077', '00063') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000120','2011-04-10', 'C0078', '00055') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000121','2011-04-12', 'C0079', '00051') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000122','2011-04-12', 'C0080', '00025') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000123','2011-04-12', 'C0081', '00019') ON CONFLICT DO NOTHING;
INSERT INTO public.sales (transno, salesdate, custno, empno) VALUES ('TR000124','2011-04-15', 'C0082', '00017') ON CONFLICT DO NOTHING;

-- Import 79 pricehist sample record(s); preserve any existing primary-key row.
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AK0001', 12) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AK0002', 8.37) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AK0003', 99.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AM0001', 36.45) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AM0002', 69.26) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AM0003', 20.43) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AM0004', 88.14) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AM0005', 49.27) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AP0001', 299.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AP0002', 304.48) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','AP0003', 349.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','MD0001', 119.68) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','MD0002', 149.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','MD0003', 239.96) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','MD0004', 132.21) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','MD0005', 825) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','MD0006', 124.29) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','NB0001', 300) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','NB0002', 298) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','NB0003', 199) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','NB0004', 279) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PA0001', 219) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PA0002', 102.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-07-12','PC0001', 454.54) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PC0001', 499.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-07-12','PC0002', 197.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PC0002', 179.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PC0003', 390) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PC0004', 538) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PF0001', 123.75) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PF0002', 64.25) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PF0003', 28.87) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PF0004', 92.85) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PF0005', 119) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PF0006', 7.5) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PR0001', 81.72) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PR0002', 99.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-05-15','PR0003', 123) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-01','MD0001', 131.65) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-01','MD0002', 164.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-01','MD0003', 263.96) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-01','MD0004', 145.43) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-01','MD0005', 907.5) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-01','MD0006', 136.72) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','PF0001', 112.5) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','PF0002', 58.41) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','PF0003', 26.25) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','PF0004', 84.41) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','PF0005', 108.18) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','PF0006', 6.82) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AM0001', 38.27) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AM0002', 72.72) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AM0003', 21.45) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AM0004', 92.55) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AM0005', 51.73) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AP0001', 314.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AP0002', 319.7) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AP0003', 367.49) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AD0001', 58) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AD0002', 69.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AD0003', 54.44) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','AD0004', 71.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','NH0001', 21.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','NH0002', 24.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-08-16','NH0003', 171.69) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','NT0001', 412.49) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','NT0002', 324.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','NT0003', 287) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','NT0004', 219.89) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','NT0005', 499.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','NT0006', 57.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','PS0001', 3200) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','PS0002', 699.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','PS0003', 599.99) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','MP0001', 199.95) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','MP0002', 126.72) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','MP0003', 425) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2010-12-01','MP0004', 302) ON CONFLICT DO NOTHING;
INSERT INTO public.pricehist (effdate, prodcode, unitprice) VALUES ('2011-02-01','NB0005', 1184.72) ON CONFLICT DO NOTHING;

-- Import 313 sale lines with effective historical unit-price snapshots.
WITH source_lines(transno, prodcode, quantity) AS (
  VALUES ('TR000001','AK0002', 10),
         ('TR000001','AM0003', 10),
         ('TR000001','MD0001', 10),
         ('TR000001','PC0002', 10),
         ('TR000002','NB0001', 5),
         ('TR000002','PR0001', 1),
         ('TR000003','PF0006', 1),
         ('TR000004','AK0003', 6),
         ('TR000004','AM0004', 6),
         ('TR000004','MD0004', 6),
         ('TR000004','NB0002', 4),
         ('TR000004','PC0003', 6),
         ('TR000004','PR0003', 2),
         ('TR000005','AK0003', 1),
         ('TR000005','MD0005', 1),
         ('TR000006','NB0001', 5),
         ('TR000006','PF0005', 5),
         ('TR000007','PF0003', 2),
         ('TR000008','AP0002', 3),
         ('TR000008','MD0002', 2),
         ('TR000008','NB0004', 1),
         ('TR000009','AM0002', 1),
         ('TR000009','MD0003', 1),
         ('TR000010','AP0001', 2),
         ('TR000010','PA0001', 5),
         ('TR000011','AK0003', 3),
         ('TR000011','AM0004', 3),
         ('TR000011','MD0003', 3),
         ('TR000011','PC0004', 3),
         ('TR000011','PR0002', 2),
         ('TR000012','NB0003', 7),
         ('TR000013','AM0005', 2),
         ('TR000013','AP0002', 1),
         ('TR000014','PF0004', 10),
         ('TR000015','AK0003', 1),
         ('TR000015','AM0001', 1),
         ('TR000015','MD0002', 1),
         ('TR000015','PC0001', 1),
         ('TR000016','AP0002', 2),
         ('TR000016','NB0002', 7),
         ('TR000016','PF0006', 1),
         ('TR000016','PR0002', 1),
         ('TR000017','PA0001', 3),
         ('TR000017','PA0002', 4),
         ('TR000018','MD0001', 9),
         ('TR000018','PC0004', 9),
         ('TR000019','AP0002', 2),
         ('TR000020','MD0005', 1),
         ('TR000021','AM0002', 3),
         ('TR000021','NB0002', 3),
         ('TR000022','MD0006', 5),
         ('TR000022','PA0002', 1),
         ('TR000022','PC0002', 5),
         ('TR000023','NB0001', 1),
         ('TR000024','PA0002', 1),
         ('TR000025','AP0002', 1),
         ('TR000026','AM0005', 1),
         ('TR000026','MD0003', 1),
         ('TR000026','PC0001', 1),
         ('TR000027','NB0003', 3),
         ('TR000027','PF0003', 1),
         ('TR000028','AM0001', 2),
         ('TR000028','PF0004', 5),
         ('TR000029','PF0001', 3),
         ('TR000030','AM0001', 5),
         ('TR000030','PA0001', 5),
         ('TR000030','PF0006', 1),
         ('TR000030','PR0003', 2),
         ('TR000031','AM0003', 20),
         ('TR000032','NB0004', 3),
         ('TR000032','PA0002', 2),
         ('TR000033','NB0001', 3),
         ('TR000034','MD0003', 1),
         ('TR000034','PC0001', 1),
         ('TR000035','NH0003', 3),
         ('TR000035','PC0004', 10),
         ('TR000035','PR0002', 2),
         ('TR000036','MD0005', 5),
         ('TR000037','AM0002', 10),
         ('TR000037','PC0004', 5),
         ('TR000038','AD0003', 1),
         ('TR000038','AK0001', 3),
         ('TR000038','PA0001', 3),
         ('TR000038','PC0003', 3),
         ('TR000039','NB0004', 10),
         ('TR000039','NH0002', 2),
         ('TR000039','PF0001', 1),
         ('TR000039','PF0006', 1),
         ('TR000040','NB0002', 15),
         ('TR000041','NB0001', 5),
         ('TR000041','PR0002', 2),
         ('TR000042','AM0005', 3),
         ('TR000042','AP0003', 1),
         ('TR000043','AD0003', 3),
         ('TR000043','NB0004', 5),
         ('TR000043','NH0003', 2),
         ('TR000043','PA0001', 5),
         ('TR000043','PF0001', 2),
         ('TR000044','AD0002', 2),
         ('TR000044','PC0001', 3),
         ('TR000045','AM0004', 5),
         ('TR000045','MD0003', 5),
         ('TR000045','PC0004', 5),
         ('TR000046','AP0001', 1),
         ('TR000046','NB0002', 10),
         ('TR000047','PA0001', 1),
         ('TR000048','AM0005', 3),
         ('TR000048','MD0001', 5),
         ('TR000048','PC0003', 5),
         ('TR000048','PF0006', 1),
         ('TR000048','PR0003', 2),
         ('TR000049','MP0001', 10),
         ('TR000049','MP0003', 10),
         ('TR000050','NT0005', 1),
         ('TR000051','MP0001', 15),
         ('TR000051','MP0004', 15),
         ('TR000051','NT0001', 15),
         ('TR000052','MP0001', 10),
         ('TR000052','MP0003', 10),
         ('TR000052','NT0001', 10),
         ('TR000053','AK0002', 20),
         ('TR000053','AM0002', 20),
         ('TR000053','AP0002', 2),
         ('TR000053','MD0001', 20),
         ('TR000053','PC0004', 20),
         ('TR000054','AP0001', 1),
         ('TR000054','NB0001', 10),
         ('TR000055','AD0003', 3),
         ('TR000055','NH0003', 2),
         ('TR000055','PF0006', 1),
         ('TR000055','PR0003', 2),
         ('TR000055','PS0001', 1),
         ('TR000056','NB0004', 5),
         ('TR000056','PA0002', 2),
         ('TR000056','PF0005', 1),
         ('TR000057','AD0004', 2),
         ('TR000057','NH0002', 2),
         ('TR000057','PF0006', 1),
         ('TR000057','PS0003', 1),
         ('TR000058','MD0005', 2),
         ('TR000058','PS0001', 1),
         ('TR000059','MP0001', 5),
         ('TR000059','NT0002', 5),
         ('TR000060','AD0004', 2),
         ('TR000060','MP0001', 3),
         ('TR000060','PS0002', 1),
         ('TR000060','PS0003', 1),
         ('TR000061','MP0001', 5),
         ('TR000061','MP0003', 5),
         ('TR000062','AD0002', 2),
         ('TR000062','NH0003', 3),
         ('TR000062','NT0006', 2),
         ('TR000062','PS0003', 1),
         ('TR000063','PS0003', 1),
         ('TR000064','MD0002', 2),
         ('TR000064','PC0004', 5),
         ('TR000064','PF0001', 2),
         ('TR000064','PF0006', 1),
         ('TR000064','PS0001', 1),
         ('TR000065','NB0004', 5),
         ('TR000065','PA0002', 2),
         ('TR000066','AM0002', 15),
         ('TR000066','MP0003', 15),
         ('TR000066','NB0002', 15),
         ('TR000067','NH0002', 3),
         ('TR000067','PS0003', 3),
         ('TR000068','MP0001', 2),
         ('TR000069','MP0003', 1),
         ('TR000070','NT0001', 3),
         ('TR000071','NT0003', 1),
         ('TR000072','NT0005', 1),
         ('TR000073','AP0002', 5),
         ('TR000073','PC0004', 40),
         ('TR000073','PR0001', 1),
         ('TR000074','AM0002', 2),
         ('TR000074','PC0002', 20),
         ('TR000074','PF0001', 1),
         ('TR000075','AM0001', 10),
         ('TR000075','AP0003', 2),
         ('TR000075','NB0001', 10),
         ('TR000075','NB0005', 5),
         ('TR000076','NB0005', 1),
         ('TR000077','NB0005', 2),
         ('TR000078','NB0005', 10),
         ('TR000079','AD0004', 2),
         ('TR000079','PS0001', 1),
         ('TR000080','NB0005', 3),
         ('TR000081','NB0005', 4),
         ('TR000081','PA0002', 4),
         ('TR000082','PC0002', 20),
         ('TR000082','PF0005', 1),
         ('TR000083','NB0005', 5),
         ('TR000083','PA0002', 5),
         ('TR000084','AM0001', 2),
         ('TR000084','NB0005', 4),
         ('TR000084','NH0003', 5),
         ('TR000084','PS0002', 1),
         ('TR000085','AP0002', 2),
         ('TR000085','PC0002', 10),
         ('TR000085','PF0006', 1),
         ('TR000086','AD0003', 3),
         ('TR000086','MD0004', 5),
         ('TR000086','PC0003', 10),
         ('TR000087','AM0001', 10),
         ('TR000087','PC0001', 3),
         ('TR000087','PC0004', 7),
         ('TR000087','PF0004', 2),
         ('TR000088','NH0003', 3),
         ('TR000088','PR0001', 5),
         ('TR000088','PS0001', 5),
         ('TR000089','NB0005', 10),
         ('TR000090','NB0005', 3),
         ('TR000090','NH0001', 1),
         ('TR000090','NH0003', 2),
         ('TR000090','PS0003', 1),
         ('TR000091','AD0003', 2),
         ('TR000091','NT0001', 3),
         ('TR000091','NT0005', 2),
         ('TR000091','PS0002', 1),
         ('TR000092','AD0003', 2),
         ('TR000092','AM0001', 5),
         ('TR000092','NB0004', 2),
         ('TR000092','PC0001', 10),
         ('TR000092','PF0006', 1),
         ('TR000093','MD0002', 10),
         ('TR000093','NH0003', 2),
         ('TR000093','PC0002', 20),
         ('TR000094','PC0002', 9),
         ('TR000094','PF0006', 1),
         ('TR000095','MD0003', 3),
         ('TR000095','NB0003', 4),
         ('TR000096','AP0002', 2),
         ('TR000096','PA0001', 1),
         ('TR000097','NB0003', 3),
         ('TR000097','PC0004', 5),
         ('TR000098','NB0001', 2),
         ('TR000098','NT0001', 2),
         ('TR000098','PC0002', 10),
         ('TR000098','PF0004', 1),
         ('TR000099','NB0005', 3),
         ('TR000099','PS0002', 1),
         ('TR000099','PS0003', 1),
         ('TR000100','NB0005', 5),
         ('TR000100','NT0002', 3),
         ('TR000100','NT0004', 3),
         ('TR000100','PA0002', 5),
         ('TR000100','PC0002', 10),
         ('TR000101','AD0001', 2),
         ('TR000101','NH0003', 1),
         ('TR000101','PC0001', 10),
         ('TR000101','PF0006', 1),
         ('TR000102','MD0001', 10),
         ('TR000102','NH0002', 1),
         ('TR000102','PC0004', 10),
         ('TR000102','PS0003', 1),
         ('TR000103','AK0001', 15),
         ('TR000103','AM0004', 15),
         ('TR000103','MD0006', 15),
         ('TR000103','PC0004', 15),
         ('TR000104','MP0002', 2),
         ('TR000104','MP0003', 3),
         ('TR000104','NB0005', 2),
         ('TR000105','NB0005', 5),
         ('TR000106','NB0005', 4),
         ('TR000107','NB0005', 5),
         ('TR000108','MP0001', 1),
         ('TR000108','NT0005', 1),
         ('TR000109','NB0005', 1),
         ('TR000110','MP0003', 2),
         ('TR000111','NB0005', 2),
         ('TR000112','NB0001', 2),
         ('TR000113','NB0005', 1),
         ('TR000114','AP0003', 1),
         ('TR000115','NB0005', 1),
         ('TR000115','NT0001', 1),
         ('TR000116','MP0003', 1),
         ('TR000116','NB0005', 1),
         ('TR000117','NT0005', 1),
         ('TR000118','NB0005', 1),
         ('TR000119','NB0005', 20),
         ('TR000119','PC0004', 100),
         ('TR000120','AD0003', 10),
         ('TR000120','NH0003', 20),
         ('TR000120','PC0004', 150),
         ('TR000120','PR0003', 10),
         ('TR000120','PS0001', 5),
         ('TR000120','PS0003', 3),
         ('TR000121','NB0005', 5),
         ('TR000121','NH0003', 5),
         ('TR000121','NT0001', 5),
         ('TR000121','PC0002', 20),
         ('TR000122','AP0002', 1),
         ('TR000122','NB0005', 10),
         ('TR000122','NH0003', 5),
         ('TR000122','PC0003', 30),
         ('TR000122','PF0001', 5),
         ('TR000122','PR0002', 5),
         ('TR000122','PS0003', 3),
         ('TR000123','AD0001', 5),
         ('TR000123','NH0003', 3),
         ('TR000123','NT0001', 3),
         ('TR000123','PC0004', 60),
         ('TR000123','PF0005', 5),
         ('TR000123','PF0006', 3),
         ('TR000123','PR0003', 5),
         ('TR000123','PS0001', 2),
         ('TR000124','AM0002', 10),
         ('TR000124','MD0006', 5),
         ('TR000124','NB0005', 3),
         ('TR000124','PC0002', 15),
         ('TR000124','PF0005', 3),
         ('TR000124','PF0006', 2),
         ('TR000124','PS0001', 3)
), priced_lines AS (
  SELECT sl.transno, sl.prodcode, sl.quantity, p.unitprice, p.effdate AS price_effdate
  FROM source_lines sl
  JOIN public.sales s ON s.transno = sl.transno AND COALESCE(s.is_deleted,FALSE)=FALSE
  LEFT JOIN LATERAL (
    SELECT ph.unitprice, ph.effdate FROM public.pricehist ph
    WHERE ph.prodcode = sl.prodcode AND ph.effdate <= s.salesdate
      AND COALESCE(ph.is_deleted,FALSE)=FALSE AND ph.unitprice > 0
    ORDER BY ph.effdate DESC LIMIT 1
  ) p ON TRUE
)
INSERT INTO public.salesdetail (transno, prodcode, quantity, unitprice, price_effdate)
SELECT transno, prodcode, quantity, unitprice, price_effdate FROM priced_lines
WHERE unitprice IS NOT NULL
ON CONFLICT DO NOTHING;

-- Backfill only matching legacy rows whose unit-price snapshot is absent.
WITH source_lines(transno, prodcode, quantity) AS (
  VALUES ('TR000001','AK0002', 10),
         ('TR000001','AM0003', 10),
         ('TR000001','MD0001', 10),
         ('TR000001','PC0002', 10),
         ('TR000002','NB0001', 5),
         ('TR000002','PR0001', 1),
         ('TR000003','PF0006', 1),
         ('TR000004','AK0003', 6),
         ('TR000004','AM0004', 6),
         ('TR000004','MD0004', 6),
         ('TR000004','NB0002', 4),
         ('TR000004','PC0003', 6),
         ('TR000004','PR0003', 2),
         ('TR000005','AK0003', 1),
         ('TR000005','MD0005', 1),
         ('TR000006','NB0001', 5),
         ('TR000006','PF0005', 5),
         ('TR000007','PF0003', 2),
         ('TR000008','AP0002', 3),
         ('TR000008','MD0002', 2),
         ('TR000008','NB0004', 1),
         ('TR000009','AM0002', 1),
         ('TR000009','MD0003', 1),
         ('TR000010','AP0001', 2),
         ('TR000010','PA0001', 5),
         ('TR000011','AK0003', 3),
         ('TR000011','AM0004', 3),
         ('TR000011','MD0003', 3),
         ('TR000011','PC0004', 3),
         ('TR000011','PR0002', 2),
         ('TR000012','NB0003', 7),
         ('TR000013','AM0005', 2),
         ('TR000013','AP0002', 1),
         ('TR000014','PF0004', 10),
         ('TR000015','AK0003', 1),
         ('TR000015','AM0001', 1),
         ('TR000015','MD0002', 1),
         ('TR000015','PC0001', 1),
         ('TR000016','AP0002', 2),
         ('TR000016','NB0002', 7),
         ('TR000016','PF0006', 1),
         ('TR000016','PR0002', 1),
         ('TR000017','PA0001', 3),
         ('TR000017','PA0002', 4),
         ('TR000018','MD0001', 9),
         ('TR000018','PC0004', 9),
         ('TR000019','AP0002', 2),
         ('TR000020','MD0005', 1),
         ('TR000021','AM0002', 3),
         ('TR000021','NB0002', 3),
         ('TR000022','MD0006', 5),
         ('TR000022','PA0002', 1),
         ('TR000022','PC0002', 5),
         ('TR000023','NB0001', 1),
         ('TR000024','PA0002', 1),
         ('TR000025','AP0002', 1),
         ('TR000026','AM0005', 1),
         ('TR000026','MD0003', 1),
         ('TR000026','PC0001', 1),
         ('TR000027','NB0003', 3),
         ('TR000027','PF0003', 1),
         ('TR000028','AM0001', 2),
         ('TR000028','PF0004', 5),
         ('TR000029','PF0001', 3),
         ('TR000030','AM0001', 5),
         ('TR000030','PA0001', 5),
         ('TR000030','PF0006', 1),
         ('TR000030','PR0003', 2),
         ('TR000031','AM0003', 20),
         ('TR000032','NB0004', 3),
         ('TR000032','PA0002', 2),
         ('TR000033','NB0001', 3),
         ('TR000034','MD0003', 1),
         ('TR000034','PC0001', 1),
         ('TR000035','NH0003', 3),
         ('TR000035','PC0004', 10),
         ('TR000035','PR0002', 2),
         ('TR000036','MD0005', 5),
         ('TR000037','AM0002', 10),
         ('TR000037','PC0004', 5),
         ('TR000038','AD0003', 1),
         ('TR000038','AK0001', 3),
         ('TR000038','PA0001', 3),
         ('TR000038','PC0003', 3),
         ('TR000039','NB0004', 10),
         ('TR000039','NH0002', 2),
         ('TR000039','PF0001', 1),
         ('TR000039','PF0006', 1),
         ('TR000040','NB0002', 15),
         ('TR000041','NB0001', 5),
         ('TR000041','PR0002', 2),
         ('TR000042','AM0005', 3),
         ('TR000042','AP0003', 1),
         ('TR000043','AD0003', 3),
         ('TR000043','NB0004', 5),
         ('TR000043','NH0003', 2),
         ('TR000043','PA0001', 5),
         ('TR000043','PF0001', 2),
         ('TR000044','AD0002', 2),
         ('TR000044','PC0001', 3),
         ('TR000045','AM0004', 5),
         ('TR000045','MD0003', 5),
         ('TR000045','PC0004', 5),
         ('TR000046','AP0001', 1),
         ('TR000046','NB0002', 10),
         ('TR000047','PA0001', 1),
         ('TR000048','AM0005', 3),
         ('TR000048','MD0001', 5),
         ('TR000048','PC0003', 5),
         ('TR000048','PF0006', 1),
         ('TR000048','PR0003', 2),
         ('TR000049','MP0001', 10),
         ('TR000049','MP0003', 10),
         ('TR000050','NT0005', 1),
         ('TR000051','MP0001', 15),
         ('TR000051','MP0004', 15),
         ('TR000051','NT0001', 15),
         ('TR000052','MP0001', 10),
         ('TR000052','MP0003', 10),
         ('TR000052','NT0001', 10),
         ('TR000053','AK0002', 20),
         ('TR000053','AM0002', 20),
         ('TR000053','AP0002', 2),
         ('TR000053','MD0001', 20),
         ('TR000053','PC0004', 20),
         ('TR000054','AP0001', 1),
         ('TR000054','NB0001', 10),
         ('TR000055','AD0003', 3),
         ('TR000055','NH0003', 2),
         ('TR000055','PF0006', 1),
         ('TR000055','PR0003', 2),
         ('TR000055','PS0001', 1),
         ('TR000056','NB0004', 5),
         ('TR000056','PA0002', 2),
         ('TR000056','PF0005', 1),
         ('TR000057','AD0004', 2),
         ('TR000057','NH0002', 2),
         ('TR000057','PF0006', 1),
         ('TR000057','PS0003', 1),
         ('TR000058','MD0005', 2),
         ('TR000058','PS0001', 1),
         ('TR000059','MP0001', 5),
         ('TR000059','NT0002', 5),
         ('TR000060','AD0004', 2),
         ('TR000060','MP0001', 3),
         ('TR000060','PS0002', 1),
         ('TR000060','PS0003', 1),
         ('TR000061','MP0001', 5),
         ('TR000061','MP0003', 5),
         ('TR000062','AD0002', 2),
         ('TR000062','NH0003', 3),
         ('TR000062','NT0006', 2),
         ('TR000062','PS0003', 1),
         ('TR000063','PS0003', 1),
         ('TR000064','MD0002', 2),
         ('TR000064','PC0004', 5),
         ('TR000064','PF0001', 2),
         ('TR000064','PF0006', 1),
         ('TR000064','PS0001', 1),
         ('TR000065','NB0004', 5),
         ('TR000065','PA0002', 2),
         ('TR000066','AM0002', 15),
         ('TR000066','MP0003', 15),
         ('TR000066','NB0002', 15),
         ('TR000067','NH0002', 3),
         ('TR000067','PS0003', 3),
         ('TR000068','MP0001', 2),
         ('TR000069','MP0003', 1),
         ('TR000070','NT0001', 3),
         ('TR000071','NT0003', 1),
         ('TR000072','NT0005', 1),
         ('TR000073','AP0002', 5),
         ('TR000073','PC0004', 40),
         ('TR000073','PR0001', 1),
         ('TR000074','AM0002', 2),
         ('TR000074','PC0002', 20),
         ('TR000074','PF0001', 1),
         ('TR000075','AM0001', 10),
         ('TR000075','AP0003', 2),
         ('TR000075','NB0001', 10),
         ('TR000075','NB0005', 5),
         ('TR000076','NB0005', 1),
         ('TR000077','NB0005', 2),
         ('TR000078','NB0005', 10),
         ('TR000079','AD0004', 2),
         ('TR000079','PS0001', 1),
         ('TR000080','NB0005', 3),
         ('TR000081','NB0005', 4),
         ('TR000081','PA0002', 4),
         ('TR000082','PC0002', 20),
         ('TR000082','PF0005', 1),
         ('TR000083','NB0005', 5),
         ('TR000083','PA0002', 5),
         ('TR000084','AM0001', 2),
         ('TR000084','NB0005', 4),
         ('TR000084','NH0003', 5),
         ('TR000084','PS0002', 1),
         ('TR000085','AP0002', 2),
         ('TR000085','PC0002', 10),
         ('TR000085','PF0006', 1),
         ('TR000086','AD0003', 3),
         ('TR000086','MD0004', 5),
         ('TR000086','PC0003', 10),
         ('TR000087','AM0001', 10),
         ('TR000087','PC0001', 3),
         ('TR000087','PC0004', 7),
         ('TR000087','PF0004', 2),
         ('TR000088','NH0003', 3),
         ('TR000088','PR0001', 5),
         ('TR000088','PS0001', 5),
         ('TR000089','NB0005', 10),
         ('TR000090','NB0005', 3),
         ('TR000090','NH0001', 1),
         ('TR000090','NH0003', 2),
         ('TR000090','PS0003', 1),
         ('TR000091','AD0003', 2),
         ('TR000091','NT0001', 3),
         ('TR000091','NT0005', 2),
         ('TR000091','PS0002', 1),
         ('TR000092','AD0003', 2),
         ('TR000092','AM0001', 5),
         ('TR000092','NB0004', 2),
         ('TR000092','PC0001', 10),
         ('TR000092','PF0006', 1),
         ('TR000093','MD0002', 10),
         ('TR000093','NH0003', 2),
         ('TR000093','PC0002', 20),
         ('TR000094','PC0002', 9),
         ('TR000094','PF0006', 1),
         ('TR000095','MD0003', 3),
         ('TR000095','NB0003', 4),
         ('TR000096','AP0002', 2),
         ('TR000096','PA0001', 1),
         ('TR000097','NB0003', 3),
         ('TR000097','PC0004', 5),
         ('TR000098','NB0001', 2),
         ('TR000098','NT0001', 2),
         ('TR000098','PC0002', 10),
         ('TR000098','PF0004', 1),
         ('TR000099','NB0005', 3),
         ('TR000099','PS0002', 1),
         ('TR000099','PS0003', 1),
         ('TR000100','NB0005', 5),
         ('TR000100','NT0002', 3),
         ('TR000100','NT0004', 3),
         ('TR000100','PA0002', 5),
         ('TR000100','PC0002', 10),
         ('TR000101','AD0001', 2),
         ('TR000101','NH0003', 1),
         ('TR000101','PC0001', 10),
         ('TR000101','PF0006', 1),
         ('TR000102','MD0001', 10),
         ('TR000102','NH0002', 1),
         ('TR000102','PC0004', 10),
         ('TR000102','PS0003', 1),
         ('TR000103','AK0001', 15),
         ('TR000103','AM0004', 15),
         ('TR000103','MD0006', 15),
         ('TR000103','PC0004', 15),
         ('TR000104','MP0002', 2),
         ('TR000104','MP0003', 3),
         ('TR000104','NB0005', 2),
         ('TR000105','NB0005', 5),
         ('TR000106','NB0005', 4),
         ('TR000107','NB0005', 5),
         ('TR000108','MP0001', 1),
         ('TR000108','NT0005', 1),
         ('TR000109','NB0005', 1),
         ('TR000110','MP0003', 2),
         ('TR000111','NB0005', 2),
         ('TR000112','NB0001', 2),
         ('TR000113','NB0005', 1),
         ('TR000114','AP0003', 1),
         ('TR000115','NB0005', 1),
         ('TR000115','NT0001', 1),
         ('TR000116','MP0003', 1),
         ('TR000116','NB0005', 1),
         ('TR000117','NT0005', 1),
         ('TR000118','NB0005', 1),
         ('TR000119','NB0005', 20),
         ('TR000119','PC0004', 100),
         ('TR000120','AD0003', 10),
         ('TR000120','NH0003', 20),
         ('TR000120','PC0004', 150),
         ('TR000120','PR0003', 10),
         ('TR000120','PS0001', 5),
         ('TR000120','PS0003', 3),
         ('TR000121','NB0005', 5),
         ('TR000121','NH0003', 5),
         ('TR000121','NT0001', 5),
         ('TR000121','PC0002', 20),
         ('TR000122','AP0002', 1),
         ('TR000122','NB0005', 10),
         ('TR000122','NH0003', 5),
         ('TR000122','PC0003', 30),
         ('TR000122','PF0001', 5),
         ('TR000122','PR0002', 5),
         ('TR000122','PS0003', 3),
         ('TR000123','AD0001', 5),
         ('TR000123','NH0003', 3),
         ('TR000123','NT0001', 3),
         ('TR000123','PC0004', 60),
         ('TR000123','PF0005', 5),
         ('TR000123','PF0006', 3),
         ('TR000123','PR0003', 5),
         ('TR000123','PS0001', 2),
         ('TR000124','AM0002', 10),
         ('TR000124','MD0006', 5),
         ('TR000124','NB0005', 3),
         ('TR000124','PC0002', 15),
         ('TR000124','PF0005', 3),
         ('TR000124','PF0006', 2),
         ('TR000124','PS0001', 3)
), priced_lines AS (
  SELECT sl.transno, sl.prodcode, sl.quantity, p.unitprice, p.effdate AS price_effdate
  FROM source_lines sl JOIN public.sales s ON s.transno=sl.transno AND COALESCE(s.is_deleted,FALSE)=FALSE
  JOIN LATERAL (SELECT ph.unitprice, ph.effdate FROM public.pricehist ph
    WHERE ph.prodcode=sl.prodcode AND ph.effdate<=s.salesdate AND COALESCE(ph.is_deleted,FALSE)=FALSE AND ph.unitprice>0
    ORDER BY ph.effdate DESC LIMIT 1) p ON TRUE
)
UPDATE public.salesdetail d SET unitprice=p.unitprice, price_effdate=p.price_effdate
FROM priced_lines p WHERE d.transno=p.transno AND d.prodcode=p.prodcode
  AND d.quantity=p.quantity AND d.is_deleted=FALSE AND d.unitprice IS NULL;

-- Import 165 payment sample record(s); preserve any existing primary-key row.
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000001','2010-06-20', '3284.7', 'TR000001') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000002','2010-07-05', '1581.72', 'TR000002') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000003','2010-07-05', '7.5', 'TR000003') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000004','2010-07-07', '57.74', 'TR000007') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000005','2010-07-09', '924.99', 'TR000005') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000006','2010-07-10', '3000', 'TR000004') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000007','2010-07-10', '309.22', 'TR000009') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000008','2010-07-12', '1393', 'TR000012') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000009','2010-07-12', '740.97', 'TR000015') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000010','2010-07-15', '1000', 'TR000006') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000011','2010-07-20', '1000', 'TR000010') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000012','2010-07-20', '1500', 'TR000011') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000013','2010-07-27', '2000', 'TR000016') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000014','2010-08-01', '403.02', 'TR000013') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000015','2010-08-01', '500', 'TR000014') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000016','2010-08-01', '4000', 'TR000018') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000017','2010-08-05', '907.5', 'TR000020') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000018','2010-08-07', '1095', 'TR000006') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000019','2010-08-10', '1000', 'TR000008') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000020','2010-08-10', '300', 'TR000023') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000021','2010-08-10', '102.99', 'TR000024') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000022','2010-08-10', '304.48', 'TR000025') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000023','2010-08-12', '1000', 'TR000017') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000024','2010-08-15', '1598.25', 'TR000011') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000025','2010-08-15', '1919.12', 'TR000018') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000026','2010-08-20', '767.77', 'TR000026') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000027','2010-08-20', '700.4', 'TR000004') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000028','2010-08-23', '608.96', 'TR000019') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000029','2010-08-30', '1000', 'TR000022') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000030','2010-08-30', '623.25', 'TR000027') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000031','2010-09-01', '500', 'TR000021') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000032','2010-09-05', '498.59', 'TR000028') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000033','2010-09-05', '429', 'TR000031') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000034','2010-09-06', '900', 'TR000033') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000035','2010-09-06', '718.5', 'TR000034') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000036','2010-09-10', '337.5', 'TR000029') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000037','2010-09-10', '601.78', 'TR000021') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000038','2010-09-10', '776.54', 'TR000022') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000039','2010-09-20', '1000', 'TR000032') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000040','2010-09-20', '4000', 'TR000035') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000041','2010-09-30', '1000', 'TR000030') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000042','2010-09-30', '4000', 'TR000036') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000043','2010-09-30', '1000', 'TR000038') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000044','2010-10-01', '1699.98', 'TR000041') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000045','2010-10-10', '539.17', 'TR000030') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000046','2010-10-10', '2095.05', 'TR000035') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000047','2010-10-10', '3417.2', 'TR000037') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000048','2010-10-23', '917.44', 'TR000038') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000049','2010-10-23', '2000', 'TR000039') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000050','2010-10-25', '3000', 'TR000040') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000051','2010-10-30', '522.68', 'TR000042') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000052','2010-11-10', '1470', 'TR000040') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000053','2010-11-20', '959.3', 'TR000039') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000054','2010-11-20', '2000', 'TR000043') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000055','2010-11-20', '219', 'TR000047') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000056','2010-12-01', '1503.6', 'TR000044') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000057','2010-12-05', '3000', 'TR000045') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000058','2010-12-10', '3294.99', 'TR000046') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000059','2010-12-10', '6249.5', 'TR000049') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000060','2010-12-10', '499.99', 'TR000050') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000061','2010-12-20', '1472.55', 'TR000045') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000062','2011-01-02', '1500', 'TR000048') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000063','2011-01-05', '5000', 'TR000051') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000064','2011-01-15', '1516.26', 'TR000048') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000065','2011-01-15', '5000', 'TR000051') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000066','2011-01-15', '599.99', 'TR000063') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000067','2011-01-20', '399.9', 'TR000068') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000068','2011-01-20', '425', 'TR000069') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000069','2011-01-25', '1237.47', 'TR000070') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000070','2011-01-25', '287', 'TR000071') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000071','2011-01-25', '499.99', 'TR000072') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000072','2011-01-30', '10000', 'TR000053') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000073','2011-01-30', '1371.02', 'TR000062') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000074','2011-01-30', '5000', 'TR000066') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000075','2011-02-01', '1000', 'TR000054') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000076','2011-02-01', '3000', 'TR000058') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000077','2011-02-02', '2369.44', 'TR000077') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000078','2011-02-05', '5000', 'TR000052') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000079','2011-02-05', '3000', 'TR000055') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000080','2011-02-05', '1709.16', 'TR000056') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000081','2011-02-05', '800.77', 'TR000057') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000082','2011-02-07', '1500', 'TR000080') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000083','2011-02-10', '5374.4', 'TR000052') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000084','2011-02-10', '5654.2', 'TR000053') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000085','2011-02-10', '2314.99', 'TR000054') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000086','2011-02-10', '2015', 'TR000058') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000087','2011-02-10', '2624.7', 'TR000059') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000088','2011-02-10', '2043.81', 'TR000060') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000089','2011-02-10', '1500', 'TR000061') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000090','2011-02-10', '3343.98', 'TR000079') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000091','2011-02-15', '1624.75', 'TR000061') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000092','2011-02-15', '6451.8', 'TR000064') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000093','2011-02-15', '1600.98', 'TR000065') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000094','2011-02-15', '1874.94', 'TR000067') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000095','2011-02-15', '4067.98', 'TR000082') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000096','2011-02-15', '3000', 'TR000083') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000097','2011-02-17', '6935.8', 'TR000066') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000098','2011-02-25', '4217.74', 'TR000074') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000099','2011-02-25', '10041.28', 'TR000075') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000100','2011-02-25', '1184.72', 'TR000076') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000101','2011-02-25', '7000', 'TR000078') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000102','2011-02-25', '2054.16', 'TR000080') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000103','2011-02-25', '7000', 'TR000088') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000104','2011-02-25', '5000', 'TR000089') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000105','2011-02-26', '3000', 'TR000081') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000106','2011-03-01', '10000', 'TR000073') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000107','2011-03-01', '4000', 'TR000087') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000108','2011-03-02', '3046.32', 'TR000091') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000109','2011-03-02', '1788.73', 'TR000094') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000110','2011-03-05', '2150.84', 'TR000081') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000111','2011-03-05', '3438.55', 'TR000083') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000112','2011-03-05', '3000', 'TR000084') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000113','2011-03-05', '2626.12', 'TR000085') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000114','2011-03-05', '1587.88', 'TR000095') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000115','2011-03-05', '858.4', 'TR000096') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000116','2011-03-10', '7000', 'TR000088') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000117','2011-03-10', '6847.2', 'TR000089') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000118','2011-03-11', '13200.22', 'TR000073') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000119','2011-03-15', '3000', 'TR000086') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000120','2011-03-15', '3489.29', 'TR000098') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000121','2011-03-15', '3000', 'TR000100') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000122','2011-03-20', '2923.67', 'TR000088') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000123','2011-03-20', '2000', 'TR000092') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000124','2011-03-20', '4000', 'TR000093') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000125','2011-03-20', '1500', 'TR000097') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000126','2011-03-20', '4854.14', 'TR000099') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000127','2011-03-30', '4519.52', 'TR000090') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000128','2011-03-30', '3000', 'TR000100') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000129','2011-04-02', '3410.45', 'TR000092') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000130','2011-04-02', '2953.08', 'TR000093') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000131','2011-04-05', '1787', 'TR000097') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000132','2011-04-05', '5000', 'TR000102') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000133','2011-04-05', '3000', 'TR000103') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000134','2011-04-05', '2000', 'TR000106') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000135','2011-04-07', '699.94', 'TR000108') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000136','2011-04-07', '1184.72', 'TR000109') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000137','2011-04-07', '850', 'TR000110') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000138','2011-04-07', '2369.44', 'TR000111') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000139','2011-04-07', '600', 'TR000112') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000140','2011-04-07', '1184.72', 'TR000113') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000141','2011-04-07', '367.49', 'TR000114') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000142','2011-04-07', '1597.21', 'TR000115') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000143','2011-04-07', '1609.72', 'TR000116') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000144','2011-04-07', '499.99', 'TR000117') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000145','2011-04-07', '1184.72', 'TR000118') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000146','2011-04-10', '3000', 'TR000100') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000147','2011-04-10', '4000', 'TR000103') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000148','2011-04-13', '4839.91', 'TR000101') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000149','2011-04-20', '2321.48', 'TR000102') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000150','2011-04-20', '4689.05', 'TR000103') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000151','2011-04-20', '5923.6', 'TR000105') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000152','2011-04-20', '20000', 'TR000119') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000153','2011-04-20', '30000', 'TR000120') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000154','2011-04-30', '3000', 'TR000104') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000155','2011-04-30', '2738.88', 'TR000106') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000156','2011-04-30', '5923.6', 'TR000107') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000157','2011-04-30', '20000', 'TR000123') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000158','2011-05-01', '20000', 'TR000119') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000159','2011-05-05', '30000', 'TR000120') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000160','2011-05-10', '37494.4', 'TR000119') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000161','2011-05-15', '17872.99', 'TR000124') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000162','2011-05-20', '21898.9', 'TR000123') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000163','2011-05-30', '43708.17', 'TR000120') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000164','2011-05-30', '12804.3', 'TR000121') ON CONFLICT DO NOTHING;
INSERT INTO public.payment (orno, paydate, amount, transno) VALUES ('OR000165','2011-05-30', '27587.77', 'TR000122') ON CONFLICT DO NOTHING;

-- Ensure no sale detail was silently skipped or mapped to a conflicting quantity.
DO $detail_check$
DECLARE
  mismatch_count INTEGER;
BEGIN
  WITH source_lines(transno, prodcode, quantity) AS (
    VALUES('TR000001','AK0002', 10),
         ('TR000001','AM0003', 10),
         ('TR000001','MD0001', 10),
         ('TR000001','PC0002', 10),
         ('TR000002','NB0001', 5),
         ('TR000002','PR0001', 1),
         ('TR000003','PF0006', 1),
         ('TR000004','AK0003', 6),
         ('TR000004','AM0004', 6),
         ('TR000004','MD0004', 6),
         ('TR000004','NB0002', 4),
         ('TR000004','PC0003', 6),
         ('TR000004','PR0003', 2),
         ('TR000005','AK0003', 1),
         ('TR000005','MD0005', 1),
         ('TR000006','NB0001', 5),
         ('TR000006','PF0005', 5),
         ('TR000007','PF0003', 2),
         ('TR000008','AP0002', 3),
         ('TR000008','MD0002', 2),
         ('TR000008','NB0004', 1),
         ('TR000009','AM0002', 1),
         ('TR000009','MD0003', 1),
         ('TR000010','AP0001', 2),
         ('TR000010','PA0001', 5),
         ('TR000011','AK0003', 3),
         ('TR000011','AM0004', 3),
         ('TR000011','MD0003', 3),
         ('TR000011','PC0004', 3),
         ('TR000011','PR0002', 2),
         ('TR000012','NB0003', 7),
         ('TR000013','AM0005', 2),
         ('TR000013','AP0002', 1),
         ('TR000014','PF0004', 10),
         ('TR000015','AK0003', 1),
         ('TR000015','AM0001', 1),
         ('TR000015','MD0002', 1),
         ('TR000015','PC0001', 1),
         ('TR000016','AP0002', 2),
         ('TR000016','NB0002', 7),
         ('TR000016','PF0006', 1),
         ('TR000016','PR0002', 1),
         ('TR000017','PA0001', 3),
         ('TR000017','PA0002', 4),
         ('TR000018','MD0001', 9),
         ('TR000018','PC0004', 9),
         ('TR000019','AP0002', 2),
         ('TR000020','MD0005', 1),
         ('TR000021','AM0002', 3),
         ('TR000021','NB0002', 3),
         ('TR000022','MD0006', 5),
         ('TR000022','PA0002', 1),
         ('TR000022','PC0002', 5),
         ('TR000023','NB0001', 1),
         ('TR000024','PA0002', 1),
         ('TR000025','AP0002', 1),
         ('TR000026','AM0005', 1),
         ('TR000026','MD0003', 1),
         ('TR000026','PC0001', 1),
         ('TR000027','NB0003', 3),
         ('TR000027','PF0003', 1),
         ('TR000028','AM0001', 2),
         ('TR000028','PF0004', 5),
         ('TR000029','PF0001', 3),
         ('TR000030','AM0001', 5),
         ('TR000030','PA0001', 5),
         ('TR000030','PF0006', 1),
         ('TR000030','PR0003', 2),
         ('TR000031','AM0003', 20),
         ('TR000032','NB0004', 3),
         ('TR000032','PA0002', 2),
         ('TR000033','NB0001', 3),
         ('TR000034','MD0003', 1),
         ('TR000034','PC0001', 1),
         ('TR000035','NH0003', 3),
         ('TR000035','PC0004', 10),
         ('TR000035','PR0002', 2),
         ('TR000036','MD0005', 5),
         ('TR000037','AM0002', 10),
         ('TR000037','PC0004', 5),
         ('TR000038','AD0003', 1),
         ('TR000038','AK0001', 3),
         ('TR000038','PA0001', 3),
         ('TR000038','PC0003', 3),
         ('TR000039','NB0004', 10),
         ('TR000039','NH0002', 2),
         ('TR000039','PF0001', 1),
         ('TR000039','PF0006', 1),
         ('TR000040','NB0002', 15),
         ('TR000041','NB0001', 5),
         ('TR000041','PR0002', 2),
         ('TR000042','AM0005', 3),
         ('TR000042','AP0003', 1),
         ('TR000043','AD0003', 3),
         ('TR000043','NB0004', 5),
         ('TR000043','NH0003', 2),
         ('TR000043','PA0001', 5),
         ('TR000043','PF0001', 2),
         ('TR000044','AD0002', 2),
         ('TR000044','PC0001', 3),
         ('TR000045','AM0004', 5),
         ('TR000045','MD0003', 5),
         ('TR000045','PC0004', 5),
         ('TR000046','AP0001', 1),
         ('TR000046','NB0002', 10),
         ('TR000047','PA0001', 1),
         ('TR000048','AM0005', 3),
         ('TR000048','MD0001', 5),
         ('TR000048','PC0003', 5),
         ('TR000048','PF0006', 1),
         ('TR000048','PR0003', 2),
         ('TR000049','MP0001', 10),
         ('TR000049','MP0003', 10),
         ('TR000050','NT0005', 1),
         ('TR000051','MP0001', 15),
         ('TR000051','MP0004', 15),
         ('TR000051','NT0001', 15),
         ('TR000052','MP0001', 10),
         ('TR000052','MP0003', 10),
         ('TR000052','NT0001', 10),
         ('TR000053','AK0002', 20),
         ('TR000053','AM0002', 20),
         ('TR000053','AP0002', 2),
         ('TR000053','MD0001', 20),
         ('TR000053','PC0004', 20),
         ('TR000054','AP0001', 1),
         ('TR000054','NB0001', 10),
         ('TR000055','AD0003', 3),
         ('TR000055','NH0003', 2),
         ('TR000055','PF0006', 1),
         ('TR000055','PR0003', 2),
         ('TR000055','PS0001', 1),
         ('TR000056','NB0004', 5),
         ('TR000056','PA0002', 2),
         ('TR000056','PF0005', 1),
         ('TR000057','AD0004', 2),
         ('TR000057','NH0002', 2),
         ('TR000057','PF0006', 1),
         ('TR000057','PS0003', 1),
         ('TR000058','MD0005', 2),
         ('TR000058','PS0001', 1),
         ('TR000059','MP0001', 5),
         ('TR000059','NT0002', 5),
         ('TR000060','AD0004', 2),
         ('TR000060','MP0001', 3),
         ('TR000060','PS0002', 1),
         ('TR000060','PS0003', 1),
         ('TR000061','MP0001', 5),
         ('TR000061','MP0003', 5),
         ('TR000062','AD0002', 2),
         ('TR000062','NH0003', 3),
         ('TR000062','NT0006', 2),
         ('TR000062','PS0003', 1),
         ('TR000063','PS0003', 1),
         ('TR000064','MD0002', 2),
         ('TR000064','PC0004', 5),
         ('TR000064','PF0001', 2),
         ('TR000064','PF0006', 1),
         ('TR000064','PS0001', 1),
         ('TR000065','NB0004', 5),
         ('TR000065','PA0002', 2),
         ('TR000066','AM0002', 15),
         ('TR000066','MP0003', 15),
         ('TR000066','NB0002', 15),
         ('TR000067','NH0002', 3),
         ('TR000067','PS0003', 3),
         ('TR000068','MP0001', 2),
         ('TR000069','MP0003', 1),
         ('TR000070','NT0001', 3),
         ('TR000071','NT0003', 1),
         ('TR000072','NT0005', 1),
         ('TR000073','AP0002', 5),
         ('TR000073','PC0004', 40),
         ('TR000073','PR0001', 1),
         ('TR000074','AM0002', 2),
         ('TR000074','PC0002', 20),
         ('TR000074','PF0001', 1),
         ('TR000075','AM0001', 10),
         ('TR000075','AP0003', 2),
         ('TR000075','NB0001', 10),
         ('TR000075','NB0005', 5),
         ('TR000076','NB0005', 1),
         ('TR000077','NB0005', 2),
         ('TR000078','NB0005', 10),
         ('TR000079','AD0004', 2),
         ('TR000079','PS0001', 1),
         ('TR000080','NB0005', 3),
         ('TR000081','NB0005', 4),
         ('TR000081','PA0002', 4),
         ('TR000082','PC0002', 20),
         ('TR000082','PF0005', 1),
         ('TR000083','NB0005', 5),
         ('TR000083','PA0002', 5),
         ('TR000084','AM0001', 2),
         ('TR000084','NB0005', 4),
         ('TR000084','NH0003', 5),
         ('TR000084','PS0002', 1),
         ('TR000085','AP0002', 2),
         ('TR000085','PC0002', 10),
         ('TR000085','PF0006', 1),
         ('TR000086','AD0003', 3),
         ('TR000086','MD0004', 5),
         ('TR000086','PC0003', 10),
         ('TR000087','AM0001', 10),
         ('TR000087','PC0001', 3),
         ('TR000087','PC0004', 7),
         ('TR000087','PF0004', 2),
         ('TR000088','NH0003', 3),
         ('TR000088','PR0001', 5),
         ('TR000088','PS0001', 5),
         ('TR000089','NB0005', 10),
         ('TR000090','NB0005', 3),
         ('TR000090','NH0001', 1),
         ('TR000090','NH0003', 2),
         ('TR000090','PS0003', 1),
         ('TR000091','AD0003', 2),
         ('TR000091','NT0001', 3),
         ('TR000091','NT0005', 2),
         ('TR000091','PS0002', 1),
         ('TR000092','AD0003', 2),
         ('TR000092','AM0001', 5),
         ('TR000092','NB0004', 2),
         ('TR000092','PC0001', 10),
         ('TR000092','PF0006', 1),
         ('TR000093','MD0002', 10),
         ('TR000093','NH0003', 2),
         ('TR000093','PC0002', 20),
         ('TR000094','PC0002', 9),
         ('TR000094','PF0006', 1),
         ('TR000095','MD0003', 3),
         ('TR000095','NB0003', 4),
         ('TR000096','AP0002', 2),
         ('TR000096','PA0001', 1),
         ('TR000097','NB0003', 3),
         ('TR000097','PC0004', 5),
         ('TR000098','NB0001', 2),
         ('TR000098','NT0001', 2),
         ('TR000098','PC0002', 10),
         ('TR000098','PF0004', 1),
         ('TR000099','NB0005', 3),
         ('TR000099','PS0002', 1),
         ('TR000099','PS0003', 1),
         ('TR000100','NB0005', 5),
         ('TR000100','NT0002', 3),
         ('TR000100','NT0004', 3),
         ('TR000100','PA0002', 5),
         ('TR000100','PC0002', 10),
         ('TR000101','AD0001', 2),
         ('TR000101','NH0003', 1),
         ('TR000101','PC0001', 10),
         ('TR000101','PF0006', 1),
         ('TR000102','MD0001', 10),
         ('TR000102','NH0002', 1),
         ('TR000102','PC0004', 10),
         ('TR000102','PS0003', 1),
         ('TR000103','AK0001', 15),
         ('TR000103','AM0004', 15),
         ('TR000103','MD0006', 15),
         ('TR000103','PC0004', 15),
         ('TR000104','MP0002', 2),
         ('TR000104','MP0003', 3),
         ('TR000104','NB0005', 2),
         ('TR000105','NB0005', 5),
         ('TR000106','NB0005', 4),
         ('TR000107','NB0005', 5),
         ('TR000108','MP0001', 1),
         ('TR000108','NT0005', 1),
         ('TR000109','NB0005', 1),
         ('TR000110','MP0003', 2),
         ('TR000111','NB0005', 2),
         ('TR000112','NB0001', 2),
         ('TR000113','NB0005', 1),
         ('TR000114','AP0003', 1),
         ('TR000115','NB0005', 1),
         ('TR000115','NT0001', 1),
         ('TR000116','MP0003', 1),
         ('TR000116','NB0005', 1),
         ('TR000117','NT0005', 1),
         ('TR000118','NB0005', 1),
         ('TR000119','NB0005', 20),
         ('TR000119','PC0004', 100),
         ('TR000120','AD0003', 10),
         ('TR000120','NH0003', 20),
         ('TR000120','PC0004', 150),
         ('TR000120','PR0003', 10),
         ('TR000120','PS0001', 5),
         ('TR000120','PS0003', 3),
         ('TR000121','NB0005', 5),
         ('TR000121','NH0003', 5),
         ('TR000121','NT0001', 5),
         ('TR000121','PC0002', 20),
         ('TR000122','AP0002', 1),
         ('TR000122','NB0005', 10),
         ('TR000122','NH0003', 5),
         ('TR000122','PC0003', 30),
         ('TR000122','PF0001', 5),
         ('TR000122','PR0002', 5),
         ('TR000122','PS0003', 3),
         ('TR000123','AD0001', 5),
         ('TR000123','NH0003', 3),
         ('TR000123','NT0001', 3),
         ('TR000123','PC0004', 60),
         ('TR000123','PF0005', 5),
         ('TR000123','PF0006', 3),
         ('TR000123','PR0003', 5),
         ('TR000123','PS0001', 2),
         ('TR000124','AM0002', 10),
         ('TR000124','MD0006', 5),
         ('TR000124','NB0005', 3),
         ('TR000124','PC0002', 15),
         ('TR000124','PF0005', 3),
         ('TR000124','PF0006', 2),
         ('TR000124','PS0001', 3)
  )
  SELECT COUNT(*) INTO mismatch_count
  FROM source_lines sl
  JOIN public.sales s ON s.transno = sl.transno
  LEFT JOIN public.salesdetail d
    ON d.transno = sl.transno AND d.prodcode = sl.prodcode
  WHERE d.transno IS NULL
     OR d.quantity IS DISTINCT FROM sl.quantity
     OR d.unitprice IS NULL
     OR d.price_effdate IS NULL;

  IF mismatch_count > 0 THEN
    RAISE EXCEPTION 'HopeDB import stopped: % sale detail record(s) are missing, quantity-conflicted, or lack historical price snapshots.', mismatch_count;
  END IF;
END;
$detail_check$;

-- Verify every supplied source key is present. Existing conflicting rows remain unchanged.
DO $verify$
DECLARE missing_rows INTEGER;
BEGIN
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('ACT'),('BR1'),('BR2'),('EXC'),('HRD'),('IT'),('PAY'),('WHS')) AS source(k1)
  WHERE NOT EXISTS (SELECT 1 FROM public.department target WHERE target.deptcode = source.k1);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % department source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('PRES'),('VP'),('MGR'),('SA1'),('SA2'),('SPVR'),('CLK1'),('CLK2'),('PR1'),('PR2'),('ANYS'),('ACCT'),('WMAN'),('HRS')) AS source(k1)
  WHERE NOT EXISTS (SELECT 1 FROM public.job target WHERE target.jobcode = source.k1);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % job source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('00001'),('00003'),('00005'),('00007'),('00009'),('00011'),('00013'),('00015'),('00017'),('00019'),('00021'),('00023'),('00025'),('00027'),('00029'),('00031'),('00033'),('00035'),('00037'),('00039'),('00041'),('00043'),('00045'),('00047'),('00049'),('00051'),('00053'),('00055'),('00057'),('00059'),('00061'),('00063')) AS source(k1)
  WHERE NOT EXISTS (SELECT 1 FROM public.employee target WHERE target.empno = source.k1);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % employee source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('00001', 'PR1', '2010-05-11'),('00001', 'PR2', '2010-12-01'),('00003', 'PR2', '2010-05-11'),('00003', 'ANYS', '2010-12-01'),('00005', 'SA1', '2010-06-23'),('00005', 'SA2', '2011-01-02'),('00007', 'ANYS', '2010-05-30'),('00007', 'MGR', '2011-01-02'),('00007', 'VP', '2011-03-31'),('00009', 'ACCT', '2010-05-30'),('00009', 'MGR', '2010-12-01'),('00011', 'PRES', '2010-06-30'),('00013', 'MGR', '2010-06-30'),('00013', 'VP', '2011-01-02'),('00013', 'VP', '2011-03-01'),('00015', 'SA1', '2010-07-05'),('00017', 'SA1', '2010-07-05'),('00017', 'SPVR', '2011-01-12'),('00019', 'SA1', '2010-07-05'),('00019', 'SA2', '2011-01-12'),('00021', 'SA1', '2010-07-05'),('00021', 'SA2', '2011-01-12'),('00023', 'MGR', '2010-07-05'),('00025', 'SA1', '2010-07-05'),('00027', 'SA1', '2010-07-05'),('00027', 'SA2', '2011-01-12'),('00029', 'SPVR', '2010-07-05'),('00029', 'MGR', '2011-01-02'),('00031', 'WMAN', '2010-07-05'),('00031', 'WMAN', '2011-12-01'),('00033', 'WMAN', '2010-07-05'),('00035', 'ACCT', '2010-07-21'),('00037', 'CLK1', '2010-07-21'),('00039', 'CLK1', '2010-07-21'),('00039', 'CLK2', '2012-06-30'),('00041', 'SPVR', '2010-09-01'),('00041', 'MGR', '2011-06-01'),('00043', 'CLK2', '2010-09-01'),('00043', 'SPVR', '2011-06-01'),('00043', 'SPVR', '2011-01-12'),('00045', 'SPVR', '2010-12-03'),('00047', 'CLK1', '2010-12-03'),('00047', 'CLK2', '2011-01-12'),('00049', 'MGR', '2010-12-03'),('00051', 'SA1', '2011-01-05'),('00053', 'SA1', '2011-01-05'),('00055', 'SA1', '2011-01-05'),('00055', 'SA2', '2011-03-01'),('00057', 'SA1', '2011-01-05'),('00057', 'PR1', '2011-06-01'),('00059', 'SA1', '2011-01-05'),('00061', 'SA1', '2011-01-05'),('00063', 'SA2', '2011-01-05'),('00063', 'SPVR', '2011-06-01')) AS source(k1,k2,k3)
  WHERE NOT EXISTS (SELECT 1 FROM public.jobhistory target WHERE target.empno = source.k1 AND target.jobcode = source.k2 AND target.effdate = source.k3::date);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % jobhistory source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('C0001'),('C0002'),('C0003'),('C0004'),('C0005'),('C0006'),('C0007'),('C0008'),('C0009'),('C0010'),('C0011'),('C0012'),('C0013'),('C0014'),('C0015'),('C0016'),('C0017'),('C0018'),('C0019'),('C0020'),('C0021'),('C0022'),('C0023'),('C0024'),('C0025'),('C0026'),('C0027'),('C0028'),('C0029'),('C0030'),('C0031'),('C0032'),('C0033'),('C0034'),('C0035'),('C0036'),('C0037'),('C0038'),('C0039'),('C0040'),('C0041'),('C0042'),('C0043'),('C0044'),('C0045'),('C0046'),('C0047'),('C0048'),('C0049'),('C0050'),('C0051'),('C0052'),('C0053'),('C0054'),('C0055'),('C0056'),('C0057'),('C0058'),('C0059'),('C0060'),('C0061'),('C0062'),('C0063'),('C0064'),('C0065'),('C0066'),('C0067'),('C0068'),('C0069'),('C0070'),('C0071'),('C0072'),('C0073'),('C0074'),('C0075'),('C0076'),('C0077'),('C0078'),('C0079'),('C0080'),('C0081'),('C0082')) AS source(k1)
  WHERE NOT EXISTS (SELECT 1 FROM public.customer target WHERE target.custno = source.k1);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % customer source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('AD0001'),('AD0002'),('AD0003'),('AD0004'),('AK0001'),('AK0002'),('AK0003'),('AM0001'),('AM0002'),('AM0003'),('AM0004'),('AM0005'),('AP0001'),('AP0002'),('AP0003'),('MD0001'),('MD0002'),('MD0003'),('MD0004'),('MD0005'),('MD0006'),('MP0001'),('MP0002'),('MP0003'),('MP0004'),('NB0001'),('NB0002'),('NB0003'),('NB0004'),('NB0005'),('NH0001'),('NH0002'),('NH0003'),('NT0001'),('NT0002'),('NT0003'),('NT0004'),('NT0005'),('NT0006'),('PA0001'),('PA0002'),('PC0001'),('PC0002'),('PC0003'),('PC0004'),('PF0001'),('PF0002'),('PF0003'),('PF0004'),('PF0005'),('PF0006'),('PR0001'),('PR0002'),('PR0003'),('PS0001'),('PS0002'),('PS0003')) AS source(k1)
  WHERE NOT EXISTS (SELECT 1 FROM public.product target WHERE target.prodcode = source.k1);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % product source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('TR000001'),('TR000002'),('TR000003'),('TR000004'),('TR000005'),('TR000006'),('TR000007'),('TR000008'),('TR000009'),('TR000010'),('TR000011'),('TR000012'),('TR000013'),('TR000014'),('TR000015'),('TR000016'),('TR000017'),('TR000018'),('TR000019'),('TR000020'),('TR000021'),('TR000022'),('TR000023'),('TR000024'),('TR000025'),('TR000026'),('TR000027'),('TR000028'),('TR000029'),('TR000030'),('TR000031'),('TR000032'),('TR000033'),('TR000034'),('TR000035'),('TR000036'),('TR000037'),('TR000038'),('TR000039'),('TR000040'),('TR000041'),('TR000042'),('TR000043'),('TR000044'),('TR000045'),('TR000046'),('TR000047'),('TR000048'),('TR000049'),('TR000050'),('TR000051'),('TR000052'),('TR000053'),('TR000054'),('TR000055'),('TR000056'),('TR000057'),('TR000058'),('TR000059'),('TR000060'),('TR000061'),('TR000062'),('TR000063'),('TR000064'),('TR000065'),('TR000066'),('TR000067'),('TR000068'),('TR000069'),('TR000070'),('TR000071'),('TR000072'),('TR000073'),('TR000074'),('TR000075'),('TR000076'),('TR000077'),('TR000078'),('TR000079'),('TR000080'),('TR000081'),('TR000082'),('TR000083'),('TR000084'),('TR000085'),('TR000086'),('TR000087'),('TR000088'),('TR000089'),('TR000090'),('TR000091'),('TR000092'),('TR000093'),('TR000094'),('TR000095'),('TR000096'),('TR000097'),('TR000098'),('TR000099'),('TR000100'),('TR000101'),('TR000102'),('TR000103'),('TR000104'),('TR000105'),('TR000106'),('TR000107'),('TR000108'),('TR000109'),('TR000110'),('TR000111'),('TR000112'),('TR000113'),('TR000114'),('TR000115'),('TR000116'),('TR000117'),('TR000118'),('TR000119'),('TR000120'),('TR000121'),('TR000122'),('TR000123'),('TR000124')) AS source(k1)
  WHERE NOT EXISTS (SELECT 1 FROM public.sales target WHERE target.transno = source.k1);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % sales source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('2010-05-15', 'AK0001'),('2010-05-15', 'AK0002'),('2010-05-15', 'AK0003'),('2010-05-15', 'AM0001'),('2010-05-15', 'AM0002'),('2010-05-15', 'AM0003'),('2010-05-15', 'AM0004'),('2010-05-15', 'AM0005'),('2010-05-15', 'AP0001'),('2010-05-15', 'AP0002'),('2010-05-15', 'AP0003'),('2010-05-15', 'MD0001'),('2010-05-15', 'MD0002'),('2010-05-15', 'MD0003'),('2010-05-15', 'MD0004'),('2010-05-15', 'MD0005'),('2010-05-15', 'MD0006'),('2010-05-15', 'NB0001'),('2010-05-15', 'NB0002'),('2010-05-15', 'NB0003'),('2010-05-15', 'NB0004'),('2010-05-15', 'PA0001'),('2010-05-15', 'PA0002'),('2010-07-12', 'PC0001'),('2010-05-15', 'PC0001'),('2010-07-12', 'PC0002'),('2010-05-15', 'PC0002'),('2010-05-15', 'PC0003'),('2010-05-15', 'PC0004'),('2010-05-15', 'PF0001'),('2010-05-15', 'PF0002'),('2010-05-15', 'PF0003'),('2010-05-15', 'PF0004'),('2010-05-15', 'PF0005'),('2010-05-15', 'PF0006'),('2010-05-15', 'PR0001'),('2010-05-15', 'PR0002'),('2010-05-15', 'PR0003'),('2010-08-01', 'MD0001'),('2010-08-01', 'MD0002'),('2010-08-01', 'MD0003'),('2010-08-01', 'MD0004'),('2010-08-01', 'MD0005'),('2010-08-01', 'MD0006'),('2010-08-16', 'PF0001'),('2010-08-16', 'PF0002'),('2010-08-16', 'PF0003'),('2010-08-16', 'PF0004'),('2010-08-16', 'PF0005'),('2010-08-16', 'PF0006'),('2010-08-16', 'AM0001'),('2010-08-16', 'AM0002'),('2010-08-16', 'AM0003'),('2010-08-16', 'AM0004'),('2010-08-16', 'AM0005'),('2010-08-16', 'AP0001'),('2010-08-16', 'AP0002'),('2010-08-16', 'AP0003'),('2010-08-16', 'AD0001'),('2010-08-16', 'AD0002'),('2010-08-16', 'AD0003'),('2010-08-16', 'AD0004'),('2010-08-16', 'NH0001'),('2010-08-16', 'NH0002'),('2010-08-16', 'NH0003'),('2010-12-01', 'NT0001'),('2010-12-01', 'NT0002'),('2010-12-01', 'NT0003'),('2010-12-01', 'NT0004'),('2010-12-01', 'NT0005'),('2010-12-01', 'NT0006'),('2010-12-01', 'PS0001'),('2010-12-01', 'PS0002'),('2010-12-01', 'PS0003'),('2010-12-01', 'MP0001'),('2010-12-01', 'MP0002'),('2010-12-01', 'MP0003'),('2010-12-01', 'MP0004'),('2011-02-01', 'NB0005')) AS source(k1,k2)
  WHERE NOT EXISTS (SELECT 1 FROM public.pricehist target WHERE target.effdate = source.k1::date AND target.prodcode = source.k2);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % pricehist source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('TR000001', 'AK0002'),('TR000001', 'AM0003'),('TR000001', 'MD0001'),('TR000001', 'PC0002'),('TR000002', 'NB0001'),('TR000002', 'PR0001'),('TR000003', 'PF0006'),('TR000004', 'AK0003'),('TR000004', 'AM0004'),('TR000004', 'MD0004'),('TR000004', 'NB0002'),('TR000004', 'PC0003'),('TR000004', 'PR0003'),('TR000005', 'AK0003'),('TR000005', 'MD0005'),('TR000006', 'NB0001'),('TR000006', 'PF0005'),('TR000007', 'PF0003'),('TR000008', 'AP0002'),('TR000008', 'MD0002'),('TR000008', 'NB0004'),('TR000009', 'AM0002'),('TR000009', 'MD0003'),('TR000010', 'AP0001'),('TR000010', 'PA0001'),('TR000011', 'AK0003'),('TR000011', 'AM0004'),('TR000011', 'MD0003'),('TR000011', 'PC0004'),('TR000011', 'PR0002'),('TR000012', 'NB0003'),('TR000013', 'AM0005'),('TR000013', 'AP0002'),('TR000014', 'PF0004'),('TR000015', 'AK0003'),('TR000015', 'AM0001'),('TR000015', 'MD0002'),('TR000015', 'PC0001'),('TR000016', 'AP0002'),('TR000016', 'NB0002'),('TR000016', 'PF0006'),('TR000016', 'PR0002'),('TR000017', 'PA0001'),('TR000017', 'PA0002'),('TR000018', 'MD0001'),('TR000018', 'PC0004'),('TR000019', 'AP0002'),('TR000020', 'MD0005'),('TR000021', 'AM0002'),('TR000021', 'NB0002'),('TR000022', 'MD0006'),('TR000022', 'PA0002'),('TR000022', 'PC0002'),('TR000023', 'NB0001'),('TR000024', 'PA0002'),('TR000025', 'AP0002'),('TR000026', 'AM0005'),('TR000026', 'MD0003'),('TR000026', 'PC0001'),('TR000027', 'NB0003'),('TR000027', 'PF0003'),('TR000028', 'AM0001'),('TR000028', 'PF0004'),('TR000029', 'PF0001'),('TR000030', 'AM0001'),('TR000030', 'PA0001'),('TR000030', 'PF0006'),('TR000030', 'PR0003'),('TR000031', 'AM0003'),('TR000032', 'NB0004'),('TR000032', 'PA0002'),('TR000033', 'NB0001'),('TR000034', 'MD0003'),('TR000034', 'PC0001'),('TR000035', 'NH0003'),('TR000035', 'PC0004'),('TR000035', 'PR0002'),('TR000036', 'MD0005'),('TR000037', 'AM0002'),('TR000037', 'PC0004'),('TR000038', 'AD0003'),('TR000038', 'AK0001'),('TR000038', 'PA0001'),('TR000038', 'PC0003'),('TR000039', 'NB0004'),('TR000039', 'NH0002'),('TR000039', 'PF0001'),('TR000039', 'PF0006'),('TR000040', 'NB0002'),('TR000041', 'NB0001'),('TR000041', 'PR0002'),('TR000042', 'AM0005'),('TR000042', 'AP0003'),('TR000043', 'AD0003'),('TR000043', 'NB0004'),('TR000043', 'NH0003'),('TR000043', 'PA0001'),('TR000043', 'PF0001'),('TR000044', 'AD0002'),('TR000044', 'PC0001'),('TR000045', 'AM0004'),('TR000045', 'MD0003'),('TR000045', 'PC0004'),('TR000046', 'AP0001'),('TR000046', 'NB0002'),('TR000047', 'PA0001'),('TR000048', 'AM0005'),('TR000048', 'MD0001'),('TR000048', 'PC0003'),('TR000048', 'PF0006'),('TR000048', 'PR0003'),('TR000049', 'MP0001'),('TR000049', 'MP0003'),('TR000050', 'NT0005'),('TR000051', 'MP0001'),('TR000051', 'MP0004'),('TR000051', 'NT0001'),('TR000052', 'MP0001'),('TR000052', 'MP0003'),('TR000052', 'NT0001'),('TR000053', 'AK0002'),('TR000053', 'AM0002'),('TR000053', 'AP0002'),('TR000053', 'MD0001'),('TR000053', 'PC0004'),('TR000054', 'AP0001'),('TR000054', 'NB0001'),('TR000055', 'AD0003'),('TR000055', 'NH0003'),('TR000055', 'PF0006'),('TR000055', 'PR0003'),('TR000055', 'PS0001'),('TR000056', 'NB0004'),('TR000056', 'PA0002'),('TR000056', 'PF0005'),('TR000057', 'AD0004'),('TR000057', 'NH0002'),('TR000057', 'PF0006'),('TR000057', 'PS0003'),('TR000058', 'MD0005'),('TR000058', 'PS0001'),('TR000059', 'MP0001'),('TR000059', 'NT0002'),('TR000060', 'AD0004'),('TR000060', 'MP0001'),('TR000060', 'PS0002'),('TR000060', 'PS0003'),('TR000061', 'MP0001'),('TR000061', 'MP0003'),('TR000062', 'AD0002'),('TR000062', 'NH0003'),('TR000062', 'NT0006'),('TR000062', 'PS0003'),('TR000063', 'PS0003'),('TR000064', 'MD0002'),('TR000064', 'PC0004'),('TR000064', 'PF0001'),('TR000064', 'PF0006'),('TR000064', 'PS0001'),('TR000065', 'NB0004'),('TR000065', 'PA0002'),('TR000066', 'AM0002'),('TR000066', 'MP0003'),('TR000066', 'NB0002'),('TR000067', 'NH0002'),('TR000067', 'PS0003'),('TR000068', 'MP0001'),('TR000069', 'MP0003'),('TR000070', 'NT0001'),('TR000071', 'NT0003'),('TR000072', 'NT0005'),('TR000073', 'AP0002'),('TR000073', 'PC0004'),('TR000073', 'PR0001'),('TR000074', 'AM0002'),('TR000074', 'PC0002'),('TR000074', 'PF0001'),('TR000075', 'AM0001'),('TR000075', 'AP0003'),('TR000075', 'NB0001'),('TR000075', 'NB0005'),('TR000076', 'NB0005'),('TR000077', 'NB0005'),('TR000078', 'NB0005'),('TR000079', 'AD0004'),('TR000079', 'PS0001'),('TR000080', 'NB0005'),('TR000081', 'NB0005'),('TR000081', 'PA0002'),('TR000082', 'PC0002'),('TR000082', 'PF0005'),('TR000083', 'NB0005'),('TR000083', 'PA0002'),('TR000084', 'AM0001'),('TR000084', 'NB0005'),('TR000084', 'NH0003'),('TR000084', 'PS0002'),('TR000085', 'AP0002'),('TR000085', 'PC0002'),('TR000085', 'PF0006'),('TR000086', 'AD0003'),('TR000086', 'MD0004'),('TR000086', 'PC0003'),('TR000087', 'AM0001'),('TR000087', 'PC0001'),('TR000087', 'PC0004'),('TR000087', 'PF0004'),('TR000088', 'NH0003'),('TR000088', 'PR0001'),('TR000088', 'PS0001'),('TR000089', 'NB0005'),('TR000090', 'NB0005'),('TR000090', 'NH0001'),('TR000090', 'NH0003'),('TR000090', 'PS0003'),('TR000091', 'AD0003'),('TR000091', 'NT0001'),('TR000091', 'NT0005'),('TR000091', 'PS0002'),('TR000092', 'AD0003'),('TR000092', 'AM0001'),('TR000092', 'NB0004'),('TR000092', 'PC0001'),('TR000092', 'PF0006'),('TR000093', 'MD0002'),('TR000093', 'NH0003'),('TR000093', 'PC0002'),('TR000094', 'PC0002'),('TR000094', 'PF0006'),('TR000095', 'MD0003'),('TR000095', 'NB0003'),('TR000096', 'AP0002'),('TR000096', 'PA0001'),('TR000097', 'NB0003'),('TR000097', 'PC0004'),('TR000098', 'NB0001'),('TR000098', 'NT0001'),('TR000098', 'PC0002'),('TR000098', 'PF0004'),('TR000099', 'NB0005'),('TR000099', 'PS0002'),('TR000099', 'PS0003'),('TR000100', 'NB0005'),('TR000100', 'NT0002'),('TR000100', 'NT0004'),('TR000100', 'PA0002'),('TR000100', 'PC0002'),('TR000101', 'AD0001'),('TR000101', 'NH0003'),('TR000101', 'PC0001'),('TR000101', 'PF0006'),('TR000102', 'MD0001'),('TR000102', 'NH0002'),('TR000102', 'PC0004'),('TR000102', 'PS0003'),('TR000103', 'AK0001'),('TR000103', 'AM0004'),('TR000103', 'MD0006'),('TR000103', 'PC0004'),('TR000104', 'MP0002'),('TR000104', 'MP0003'),('TR000104', 'NB0005'),('TR000105', 'NB0005'),('TR000106', 'NB0005'),('TR000107', 'NB0005'),('TR000108', 'MP0001'),('TR000108', 'NT0005'),('TR000109', 'NB0005'),('TR000110', 'MP0003'),('TR000111', 'NB0005'),('TR000112', 'NB0001'),('TR000113', 'NB0005'),('TR000114', 'AP0003'),('TR000115', 'NB0005'),('TR000115', 'NT0001'),('TR000116', 'MP0003'),('TR000116', 'NB0005'),('TR000117', 'NT0005'),('TR000118', 'NB0005'),('TR000119', 'NB0005'),('TR000119', 'PC0004'),('TR000120', 'AD0003'),('TR000120', 'NH0003'),('TR000120', 'PC0004'),('TR000120', 'PR0003'),('TR000120', 'PS0001'),('TR000120', 'PS0003'),('TR000121', 'NB0005'),('TR000121', 'NH0003'),('TR000121', 'NT0001'),('TR000121', 'PC0002'),('TR000122', 'AP0002'),('TR000122', 'NB0005'),('TR000122', 'NH0003'),('TR000122', 'PC0003'),('TR000122', 'PF0001'),('TR000122', 'PR0002'),('TR000122', 'PS0003'),('TR000123', 'AD0001'),('TR000123', 'NH0003'),('TR000123', 'NT0001'),('TR000123', 'PC0004'),('TR000123', 'PF0005'),('TR000123', 'PF0006'),('TR000123', 'PR0003'),('TR000123', 'PS0001'),('TR000124', 'AM0002'),('TR000124', 'MD0006'),('TR000124', 'NB0005'),('TR000124', 'PC0002'),('TR000124', 'PF0005'),('TR000124', 'PF0006'),('TR000124', 'PS0001')) AS source(k1,k2)
  WHERE NOT EXISTS (SELECT 1 FROM public.salesdetail target WHERE target.transno = source.k1 AND target.prodcode = source.k2);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % salesdetail source key(s) missing.', missing_rows; END IF;
  SELECT COUNT(*) INTO missing_rows FROM (VALUES ('OR000001'),('OR000002'),('OR000003'),('OR000004'),('OR000005'),('OR000006'),('OR000007'),('OR000008'),('OR000009'),('OR000010'),('OR000011'),('OR000012'),('OR000013'),('OR000014'),('OR000015'),('OR000016'),('OR000017'),('OR000018'),('OR000019'),('OR000020'),('OR000021'),('OR000022'),('OR000023'),('OR000024'),('OR000025'),('OR000026'),('OR000027'),('OR000028'),('OR000029'),('OR000030'),('OR000031'),('OR000032'),('OR000033'),('OR000034'),('OR000035'),('OR000036'),('OR000037'),('OR000038'),('OR000039'),('OR000040'),('OR000041'),('OR000042'),('OR000043'),('OR000044'),('OR000045'),('OR000046'),('OR000047'),('OR000048'),('OR000049'),('OR000050'),('OR000051'),('OR000052'),('OR000053'),('OR000054'),('OR000055'),('OR000056'),('OR000057'),('OR000058'),('OR000059'),('OR000060'),('OR000061'),('OR000062'),('OR000063'),('OR000064'),('OR000065'),('OR000066'),('OR000067'),('OR000068'),('OR000069'),('OR000070'),('OR000071'),('OR000072'),('OR000073'),('OR000074'),('OR000075'),('OR000076'),('OR000077'),('OR000078'),('OR000079'),('OR000080'),('OR000081'),('OR000082'),('OR000083'),('OR000084'),('OR000085'),('OR000086'),('OR000087'),('OR000088'),('OR000089'),('OR000090'),('OR000091'),('OR000092'),('OR000093'),('OR000094'),('OR000095'),('OR000096'),('OR000097'),('OR000098'),('OR000099'),('OR000100'),('OR000101'),('OR000102'),('OR000103'),('OR000104'),('OR000105'),('OR000106'),('OR000107'),('OR000108'),('OR000109'),('OR000110'),('OR000111'),('OR000112'),('OR000113'),('OR000114'),('OR000115'),('OR000116'),('OR000117'),('OR000118'),('OR000119'),('OR000120'),('OR000121'),('OR000122'),('OR000123'),('OR000124'),('OR000125'),('OR000126'),('OR000127'),('OR000128'),('OR000129'),('OR000130'),('OR000131'),('OR000132'),('OR000133'),('OR000134'),('OR000135'),('OR000136'),('OR000137'),('OR000138'),('OR000139'),('OR000140'),('OR000141'),('OR000142'),('OR000143'),('OR000144'),('OR000145'),('OR000146'),('OR000147'),('OR000148'),('OR000149'),('OR000150'),('OR000151'),('OR000152'),('OR000153'),('OR000154'),('OR000155'),('OR000156'),('OR000157'),('OR000158'),('OR000159'),('OR000160'),('OR000161'),('OR000162'),('OR000163'),('OR000164'),('OR000165')) AS source(k1)
  WHERE NOT EXISTS (SELECT 1 FROM public.payment target WHERE target.orno = source.k1);
  IF missing_rows > 0 THEN RAISE EXCEPTION 'HopeDB import incomplete: % payment source key(s) missing.', missing_rows; END IF;
END;
$verify$;
